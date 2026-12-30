import { randomUUID } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import type { Collection, Db } from "mongodb";
import {
  calculateStats,
  normalizeCategory,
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

const storedPlacesSchema = z.array(persistedPlaceSchema);

export type Awaitable<T> = T | Promise<T>;

/** Store for one user's journal. Every operation is already scoped to its owner. */
export interface UserPlaceStore {
  count(): Awaitable<number>;
  list(filters?: PlaceListQuery): Awaitable<Place[]>;
  get(id: string): Awaitable<Place | undefined>;
  create(input: PlaceInput): Awaitable<Place>;
  update(id: string, patch: PlaceUpdateInput): Awaitable<Place | undefined>;
  remove(id: string): Awaitable<boolean>;
  stats(): Awaitable<PlaceStats>;
  listTrips(): Awaitable<Trip[]>;
  getTrip(id: string): Awaitable<Trip | undefined>;
  createTrip(input: TripInput): Awaitable<Trip>;
  updateTrip(id: string, patch: TripUpdateInput): Awaitable<Trip | undefined>;
  removeTrip(id: string): Awaitable<boolean>;
  /** Clears any chapter cover that references a photo being deleted. */
  clearTripCoverImage(placeId: string, imageId: string): Awaitable<void>;
}

/** Root repository hands each request a store that cannot access another user's journal. */
export interface PlaceRepository {
  forUser(userId: string): UserPlaceStore;
  ensureUser(userId: string): Promise<void>;
}

interface PlaceDocument extends Place {
  userId: string;
}

interface TripDocument extends Trip {
  userId: string;
}

interface MigrationDocument {
  _id: string;
  ownerId?: string;
  imported?: boolean;
  updatedAt?: Date;
}

interface InitializedUserDocument {
  _id: string;
  initializedAt: Date;
}

export interface MongoPlaceRepositoryOptions {
  db: Db;
  legacyFilePath: string;
  now?: () => Date;
}

export class MongoPlaceRepository implements PlaceRepository {
  private readonly places: Collection<PlaceDocument>;
  private readonly trips: Collection<TripDocument>;
  private readonly migrations: Collection<MigrationDocument>;
  private readonly initializedUsers: Collection<InitializedUserDocument>;
  private readonly legacyFilePath: string;
  private readonly now: () => Date;

  constructor(options: MongoPlaceRepositoryOptions) {
    this.places = options.db.collection<PlaceDocument>("places");
    this.trips = options.db.collection<TripDocument>("trips");
    this.migrations = options.db.collection<MigrationDocument>("atlas_migrations");
    this.initializedUsers = options.db.collection<InitializedUserDocument>("atlas_initialized_users");
    this.legacyFilePath = options.legacyFilePath;
    this.now = options.now ?? (() => new Date());
  }

  forUser(userId: string): UserPlaceStore {
    return new MongoUserPlaceStore(this.places, this.trips, userId, this.now);
  }

  async ensureIndexes(): Promise<void> {
    await this.places.createIndex({ userId: 1, id: 1 }, { unique: true });
    await this.trips.createIndex({ userId: 1, id: 1 }, { unique: true });
  }

  async ensureUser(userId: string): Promise<void> {
    if (await this.initializedUsers.findOne({ _id: userId })) return;

    const claim = await this.claimLegacyImport(userId);
    const places = claim.ownerId === userId && !claim.imported ? (this.readLegacyPlaces() ?? []) : [];

    if (places.length > 0) {
      await this.places.bulkWrite(
        places.map((place) => ({
          updateOne: {
            filter: { userId, id: place.id },
            update: { $setOnInsert: { ...place, userId } },
            upsert: true,
          },
        })),
        { ordered: true },
      );
    }

    if (claim.ownerId === userId && !claim.imported) {
      await this.migrations.updateOne(
        { _id: "legacy-places-import", ownerId: userId },
        { $set: { imported: true, updatedAt: this.now() } },
      );
    }

    await this.initializedUsers.updateOne(
      { _id: userId },
      { $setOnInsert: { initializedAt: this.now() } },
      { upsert: true },
    );
  }

  private async claimLegacyImport(userId: string): Promise<MigrationDocument> {
    try {
      const claimed = await this.migrations.findOneAndUpdate(
        { _id: "legacy-places-import" },
        { $setOnInsert: { ownerId: userId, imported: false, updatedAt: this.now() } },
        { upsert: true, returnDocument: "after" },
      );
      if (claimed) return claimed;
    } catch (error) {
      // A simultaneous first signup may win the unique _id upsert. Read its claim below.
      if (!(error && typeof error === "object" && "code" in error && error.code === 11000)) throw error;
    }

    const existing = await this.migrations.findOne({ _id: "legacy-places-import" });
    if (!existing) throw new Error("Could not claim legacy places import.");
    return existing;
  }

  private readLegacyPlaces(): Place[] | null {
    if (!existsSync(this.legacyFilePath)) return null;
    const parsed: unknown = JSON.parse(readFileSync(this.legacyFilePath, "utf8"));
    return storedPlacesSchema.parse(parsed);
  }

}

class MongoUserPlaceStore implements UserPlaceStore {
  constructor(
    private readonly places: Collection<PlaceDocument>,
    private readonly trips: Collection<TripDocument>,
    private readonly userId: string,
    private readonly now: () => Date,
  ) {}

  count(): Promise<number> {
    return this.places.countDocuments({ userId: this.userId });
  }

  async list(filters: PlaceListQuery = {}): Promise<Place[]> {
    const documents = await this.places.find({ userId: this.userId }).sort({ updatedAt: -1 }).toArray();
    const query = filters.q?.trim().toLowerCase();
    const country = filters.country?.trim().toLowerCase();
    return documents
      .map((place) => this.toPlace(place))
      .filter((place) => {
        if (filters.category && place.category !== filters.category) return false;
        if (filters.status && place.status !== filters.status) return false;
        if (country && place.country.toLowerCase() !== country) return false;
        if (query && !`${place.name} ${place.country} ${place.notes}`.toLowerCase().includes(query)) return false;
        return true;
      });
  }

  async get(id: string): Promise<Place | undefined> {
    const place = await this.places.findOne({ userId: this.userId, id });
    if (!place) return undefined;
    return this.toPlace(place);
  }

  /** Older documents may still carry beach/mountain; expose them as nature. */
  private toPlace(document: PlaceDocument & { _id?: unknown }): Place {
    const { _id: _mongoId, userId: _userId, ...place } = document;
    return { ...place, category: normalizeCategory(place.category) };
  }

  async create(input: PlaceInput): Promise<Place> {
    const timestamp = this.now().toISOString();
    const normalized = normalizePlaceInput(input);
    const place: Place = {
      ...normalized,
      id: randomUUID(),
      rating: normalized.rating ?? null,
      createdAt: timestamp,
      updatedAt: timestamp,
    };
    await this.places.insertOne({ ...place, userId: this.userId });
    return place;
  }

  async update(id: string, patch: PlaceUpdateInput): Promise<Place | undefined> {
    const existing = await this.get(id);
    if (!existing) return undefined;
    const merged = normalizePlaceInput({ ...existing, ...patch });
    const updated: Place = {
      ...merged,
      id: existing.id,
      createdAt: existing.createdAt,
      updatedAt: this.now().toISOString(),
    };
    await this.places.updateOne({ userId: this.userId, id }, { $set: { ...updated, userId: this.userId } });
    return updated;
  }

  async remove(id: string): Promise<boolean> {
    const result = await this.places.deleteOne({ userId: this.userId, id });
    if (result.deletedCount > 0) {
      const updatedAt = this.now().toISOString();
      await this.trips.updateMany(
        { userId: this.userId, "cover.placeId": id },
        { $set: { cover: null, updatedAt } },
      );
      await this.trips.updateMany(
        { userId: this.userId, placeIds: id },
        { $pull: { placeIds: id }, $set: { updatedAt } },
      );
    }
    return result.deletedCount > 0;
  }

  async stats(): Promise<PlaceStats> {
    return calculateStats(await this.list());
  }

  async listTrips(): Promise<Trip[]> {
    const trips = await this.trips.find({ userId: this.userId }).toArray();
    return sortTrips(trips.map(({ _id: _mongoId, userId: _userId, ...trip }) => trip));
  }

  async getTrip(id: string): Promise<Trip | undefined> {
    const trip = await this.trips.findOne({ userId: this.userId, id });
    if (!trip) return undefined;
    const { _id: _mongoId, userId: _userId, ...result } = trip;
    return result;
  }

  async createTrip(input: TripInput): Promise<Trip> {
    const timestamp = this.now().toISOString();
    const trip: Trip = {
      ...input,
      id: randomUUID(),
      createdAt: timestamp,
      updatedAt: timestamp,
    };
    await this.trips.insertOne({ ...trip, userId: this.userId });
    return trip;
  }

  async updateTrip(id: string, patch: TripUpdateInput): Promise<Trip | undefined> {
    const existing = await this.getTrip(id);
    if (!existing) return undefined;
    const merged: Trip = { ...existing, ...patch, id: existing.id, createdAt: existing.createdAt, updatedAt: this.now().toISOString() };
    if (merged.cover && !merged.placeIds.includes(merged.cover.placeId)) merged.cover = null;
    await this.trips.updateOne({ userId: this.userId, id }, { $set: { ...merged, userId: this.userId } });
    return merged;
  }

  async removeTrip(id: string): Promise<boolean> {
    const result = await this.trips.deleteOne({ userId: this.userId, id });
    return result.deletedCount > 0;
  }

  async clearTripCoverImage(placeId: string, imageId: string): Promise<void> {
    await this.trips.updateMany(
      { userId: this.userId, "cover.placeId": placeId, "cover.imageId": imageId },
      { $set: { cover: null, updatedAt: this.now().toISOString() } },
    );
  }
}

/** In-memory repository retained for deterministic API tests. Production uses MongoPlaceRepository. */
export class MemoryPlaceRepository implements PlaceRepository {
  constructor(private readonly store: UserPlaceStore) {}

  forUser(_userId: string): UserPlaceStore {
    return this.store;
  }

  async ensureUser(_userId: string): Promise<void> {}
}

