import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import {
  calculateStats,
  normalizePlaceInput,
  persistedPlaceSchema,
  sortTrips,
  type Place,
  type PlaceInput,
  type PlaceListQuery,
  type PlaceStats,
  type PlaceUpdateInput,
  type Trip,
  type TripInput,
  type TripUpdateInput,
} from "@atlas/shared";
import { z } from "zod";
import { SEED_PLACES } from "./seed.js";
import type { PlaceRepository } from "./repository.js";

const storedPlacesSchema = z.array(persistedPlaceSchema);
const DAY_MS = 24 * 60 * 60 * 1000;

export interface PlaceStoreOptions {
  /** Absolute path to the JSON file. Pass `null` for a non-persistent in-memory store. */
  filePath: string | null;
  seed?: boolean;
  now?: () => Date;
}

export class PlaceStore implements PlaceRepository {
  private places: Place[] = [];
  private trips: Trip[] = [];
  private readonly filePath: string | null;
  private readonly now: () => Date;

  constructor(options: PlaceStoreOptions) {
    this.filePath = options.filePath;
    this.now = options.now ?? (() => new Date());

    if (this.filePath && existsSync(this.filePath)) {
      this.load();
    } else if (options.seed !== false) {
      this.places = this.buildSeedPlaces();
      this.persist();
    }
  }

  forUser(_userId: string): this {
    return this;
  }

  async ensureUser(_userId: string): Promise<void> {}

  count(): number {
    return this.places.length;
  }

  list(filters: PlaceListQuery = {}): Place[] {
    const query = filters.q?.trim().toLowerCase();
    const country = filters.country?.trim().toLowerCase();

    return this.places
      .filter((place) => {
        if (filters.category && place.category !== filters.category) return false;
        if (filters.status && place.status !== filters.status) return false;
        if (country && place.country.toLowerCase() !== country) return false;
        if (query) {
          const haystack = `${place.name} ${place.country} ${place.notes}`.toLowerCase();
          if (!haystack.includes(query)) return false;
        }
        return true;
      })
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  get(id: string): Place | undefined {
    return this.places.find((place) => place.id === id);
  }

  create(input: PlaceInput): Place {
    const timestamp = this.now().toISOString();
    const normalized = normalizePlaceInput(input);
    const place: Place = {
      ...normalized,
      id: randomUUID(),
      rating: normalized.rating ?? null,
      createdAt: timestamp,
      updatedAt: timestamp,
    };

    this.places.push(place);
    this.persist();
    return place;
  }

  update(id: string, patch: PlaceUpdateInput): Place | undefined {
    const index = this.places.findIndex((place) => place.id === id);
    if (index === -1) return undefined;

    const existing = this.places[index]!;
    const merged: Place = {
      ...existing,
      ...patch,
      id: existing.id,
      createdAt: existing.createdAt,
      updatedAt: this.now().toISOString(),
    };
    const normalized = normalizePlaceInput(merged);

    this.places[index] = normalized;
    this.persist();
    return normalized;
  }

  remove(id: string): boolean {
    const index = this.places.findIndex((place) => place.id === id);
    if (index === -1) return false;

    this.places.splice(index, 1);
    const timestamp = this.now().toISOString();
    this.trips = this.trips.map((trip) => {
      const hadPlace = trip.placeIds.includes(id) || trip.cover?.placeId === id;
      if (!hadPlace) return trip;
      return {
        ...trip,
        placeIds: trip.placeIds.filter((placeId) => placeId !== id),
        cover: trip.cover?.placeId === id ? null : trip.cover,
        updatedAt: timestamp,
      };
    });
    this.persist();
    return true;
  }

  stats(): PlaceStats {
    return calculateStats(this.places);
  }

  listTrips(): Trip[] {
    return sortTrips(this.trips);
  }

  getTrip(id: string): Trip | undefined {
    return this.trips.find((trip) => trip.id === id);
  }

  createTrip(input: TripInput): Trip {
    const timestamp = this.now().toISOString();
    const trip: Trip = {
      ...input,
      id: randomUUID(),
      createdAt: timestamp,
      updatedAt: timestamp,
    };
    this.trips.push(trip);
    return trip;
  }

  updateTrip(id: string, patch: TripUpdateInput): Trip | undefined {
    const index = this.trips.findIndex((trip) => trip.id === id);
    if (index === -1) return undefined;
    const existing = this.trips[index]!;
    const merged: Trip = {
      ...existing,
      ...patch,
      id: existing.id,
      createdAt: existing.createdAt,
      updatedAt: this.now().toISOString(),
    };
    if (merged.cover && !merged.placeIds.includes(merged.cover.placeId)) merged.cover = null;
    this.trips[index] = merged;
    return merged;
  }

  removeTrip(id: string): boolean {
    const index = this.trips.findIndex((trip) => trip.id === id);
    if (index === -1) return false;
    this.trips.splice(index, 1);
    return true;
  }

  clearTripCoverImage(placeId: string, imageId: string): void {
    const timestamp = this.now().toISOString();
    this.trips = this.trips.map((trip) =>
      trip.cover?.placeId === placeId && trip.cover.imageId === imageId
        ? { ...trip, cover: null, updatedAt: timestamp }
        : trip,
    );
  }

  private load(): void {
    const filePath = this.filePath;
    if (!filePath) return;

    try {
      const raw = JSON.parse(readFileSync(filePath, "utf8")) as unknown;
      this.places = storedPlacesSchema.parse(raw);
    } catch (error) {
      throw new Error(
        `Could not read places from ${filePath}. Fix or remove the file and restart. ${error instanceof Error ? error.message : ""}`,
      );
    }
  }

  private persist(): void {
    if (!this.filePath) return;

    mkdirSync(dirname(this.filePath), { recursive: true });
    const temporaryPath = `${this.filePath}.${process.pid}.tmp`;
    writeFileSync(temporaryPath, `${JSON.stringify(this.places, null, 2)}\n`, "utf8");
    renameSync(temporaryPath, this.filePath);
  }

  private buildSeedPlaces(): Place[] {
    const now = this.now().getTime();
    return SEED_PLACES.map(({ daysAgo, ...input }) => {
      const timestamp = new Date(now - daysAgo * DAY_MS).toISOString();
      return {
        ...input,
        id: randomUUID(),
        rating: input.status === "visited" ? input.rating : null,
        createdAt: timestamp,
        updatedAt: timestamp,
      };
    });
  }
}
