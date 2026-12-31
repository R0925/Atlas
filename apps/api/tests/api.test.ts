import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { GeocodeResult, Place, PlaceInput, PlaceListResponse, PlaceStats, Trip, TripListResponse } from "@atlas/shared";
import type { PlaceImage, PlaceImageRepository } from "../src/images.js";
import type { PlaceVideo, PlaceVideoRepository } from "../src/videos.js";
import { afterEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { PlaceStore } from "../src/store.js";

const fixedNow = () => new Date("2026-06-01T12:00:00.000Z");

const sampleInput: PlaceInput = {
  name: "  Mount Fuji  ",
  country: "Japan",
  category: "fun",
  status: "planned",
  notes: "  Sunrise from the summit.  ",
  lat: 35.3606,
  lng: 138.7274,
  rating: 5,
};

function makeApp(
  options: {
    seed?: boolean;
    geocode?: (query: string, language: string) => Promise<GeocodeResult[]>;
    images?: PlaceImageRepository;
    videos?: PlaceVideoRepository;
  } = {},
) {
  const store = new PlaceStore({ filePath: null, seed: options.seed ?? true, now: fixedNow });
  return {
    app: createApp(store, {
      enableLogger: false,
      geocode: options.geocode,
      images: options.images,
      videos: options.videos,
      getSession: async () => ({ user: { id: "test-user" } }),
    }),
    store,
  };
}

function jsonRequest(method: string, body: unknown) {
  return {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  };
}

const temporaryDirectories: string[] = [];

afterEach(() => {
  for (const directory of temporaryDirectories.splice(0)) {
    rmSync(directory, { recursive: true, force: true });
  }
});

describe("service routes", () => {
  it("reports enabled OAuth2 providers without exposing credentials", async () => {
    const store = new PlaceStore({ filePath: null, seed: false, now: fixedNow });
    const app = createApp(store, {
      enableLogger: false,
      oauthProviders: [
        { id: "google", name: "Google", icon: "google" },
        { id: "github", name: "GitHub", icon: "github" },
      ],
    });
    const response = await app.request("/api/auth/providers");
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      providers: [
        { id: "google", name: "Google", icon: "google" },
        { id: "github", name: "GitHub", icon: "github" },
      ],
    });
  });

  it("requires a session to access private journals", async () => {
    const store = new PlaceStore({ filePath: null, seed: true, now: fixedNow });
    const app = createApp(store, { enableLogger: false, getSession: async () => null });
    const response = await app.request("/api/places");
    expect(response.status).toBe(401);
    expect(await response.json()).toMatchObject({ error: { code: "UNAUTHORIZED" } });
  });

  it("scopes place access to the authenticated user", async () => {
    const stores = new Map<string, PlaceStore>();
    const repository = {
      forUser(userId: string) {
        let store = stores.get(userId);
        if (!store) {
          store = new PlaceStore({ filePath: null, seed: false, now: fixedNow });
          stores.set(userId, store);
        }
        return store;
      },
      async ensureUser() {},
    };
    const app = createApp(repository, {
      enableLogger: false,
      getSession: async (headers) => ({ user: { id: headers.get("x-test-user") ?? "first-user" } }),
    });
    const first = await app.request("/api/places", jsonRequest("POST", sampleInput));
    expect(first.status).toBe(201);
    const created = (await first.json()) as { data: Place };

    const secondUserHeaders = { "x-test-user": "second-user" };
    const secondList = await app.request("/api/places", { headers: secondUserHeaders });
    expect((await secondList.json() as PlaceListResponse).data).toEqual([]);
    const cannotRead = await app.request(`/api/places/${created.data.id}`, { headers: secondUserHeaders });
    expect(cannotRead.status).toBe(404);
  });

  it("describes the API and reports health", async () => {
    const { app } = makeApp();

    const root = await app.request("/");
    expect(root.status).toBe(200);
    expect(await root.json()).toMatchObject({ name: "Atlas API" });

    const health = await app.request("/health");
    expect(health.status).toBe(200);
    expect(await health.json()).toMatchObject({ status: "ok" });
  });

  it("returns a JSON 404 for unknown routes", async () => {
    const { app } = makeApp();
    const response = await app.request("/api/nowhere");
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({
      error: { code: "NOT_FOUND", message: "That route doesn't exist on this map." },
    });
  });
});

describe("GET /api/places", () => {
  it("lists seeded places with metadata", async () => {
    const { app } = makeApp();
    const response = await app.request("/api/places");
    expect(response.status).toBe(200);

    const body = (await response.json()) as PlaceListResponse;
    expect(body.data).toHaveLength(14);
    expect(body.meta).toEqual({ total: 14, filtered: 14 });
    expect(body.data.every((place) => place.status !== "visited" || place.rating !== null)).toBe(true);
    expect(body.data.every((place) => place.status === "visited" || place.rating === null)).toBe(true);
  });

  it("filters by status, category, country and free-text query", async () => {
    const { app } = makeApp();

    const visited = await app.request("/api/places?status=visited");
    const visitedBody = (await visited.json()) as PlaceListResponse;
    expect(visitedBody.data).toHaveLength(6);
    expect(visitedBody.meta).toEqual({ total: 14, filtered: 6 });

    const food = await app.request("/api/places?category=food");
    const foodBody = (await food.json()) as PlaceListResponse;
    expect(foodBody.data.map((place) => place.name).sort()).toEqual(["Hanoi", "Mexico City"]);

    const japan = await app.request("/api/places?country=Japan");
    const japanBody = (await japan.json()) as PlaceListResponse;
    expect(japanBody.data.map((place) => place.name)).toEqual(["Kyoto"]);

    const search = await app.request("/api/places?q=lemon");
    const searchBody = (await search.json()) as PlaceListResponse;
    expect(searchBody.data.map((place) => place.name)).toEqual(["Amalfi Coast"]);

    const combined = await app.request("/api/places?status=dreaming&category=nature");
    const combinedBody = (await combined.json()) as PlaceListResponse;
    expect(combinedBody.data.map((place) => place.name)).toEqual(["Queenstown", "Patagonia"]);
  });

  it("rejects invalid filter values", async () => {
    const { app } = makeApp();
    const response = await app.request("/api/places?status=maybe");
    expect(response.status).toBe(422);
    const body = (await response.json()) as { error: { code: string; details: Record<string, string[]> } };
    expect(body.error.code).toBe("VALIDATION_ERROR");
    expect(body.error.details.status).toBeDefined();
  });
});

describe("POST /api/places", () => {
  it("creates a place, trims fields, and clears ratings for unvisited places", async () => {
    const { app } = makeApp({ seed: false });

    const response = await app.request("/api/places", jsonRequest("POST", sampleInput));
    expect(response.status).toBe(201);
    expect(response.headers.get("location")).toMatch(/^\/api\/places\//);

    const { data } = (await response.json()) as { data: Place };
    expect(data).toMatchObject({
      name: "Mount Fuji",
      country: "Japan",
      category: "fun",
      status: "planned",
      notes: "Sunrise from the summit.",
      lat: 35.3606,
      lng: 138.7274,
      rating: null,
      createdAt: "2026-06-01T12:00:00.000Z",
      updatedAt: "2026-06-01T12:00:00.000Z",
    });
    expect(data.id).toMatch(/^[0-9a-f-]{36}$/);

    const fetched = await app.request(`/api/places/${data.id}`);
    expect(fetched.status).toBe(200);
    expect(((await fetched.json()) as { data: Place }).data).toEqual(data);

    const stats = (await (await app.request("/api/stats")).json()) as { data: PlaceStats };
    expect(stats.data).toMatchObject({ total: 1, planned: 1, countries: 1, averageRating: null });
  });

  it("keeps a rating when the place is created as visited", async () => {
    const { app } = makeApp({ seed: false });
    const response = await app.request(
      "/api/places",
      jsonRequest("POST", { ...sampleInput, status: "visited", rating: 4 }),
    );
    expect(response.status).toBe(201);
    expect(((await response.json()) as { data: Place }).data.rating).toBe(4);
  });

  it("returns field-level validation errors", async () => {
    const { app } = makeApp({ seed: false });
    const response = await app.request(
      "/api/places",
      jsonRequest("POST", { ...sampleInput, name: "   ", lat: 120, lng: "east", rating: 9, surprise: true }),
    );

    expect(response.status).toBe(422);
    const body = (await response.json()) as {
      error: { code: string; message: string; details: Record<string, string[]> };
    };
    expect(body.error.code).toBe("VALIDATION_ERROR");
    expect(body.error.details).toMatchObject({
      name: expect.any(Array),
      lat: expect.any(Array),
      lng: expect.any(Array),
      rating: expect.any(Array),
    });
  });

  it("rejects malformed JSON", async () => {
    const { app } = makeApp({ seed: false });
    const response = await app.request("/api/places", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{not json",
    });
    expect(response.status).toBe(400);
    expect(((await response.json()) as { error: { code: string } }).error.code).toBe("INVALID_JSON");
  });
});

describe("PATCH & DELETE /api/places/:id", () => {
  it("updates a place and clears the rating when it is no longer visited", async () => {
    const { app, store } = makeApp({ seed: false });
    const created = store.create({ ...sampleInput, status: "visited", rating: 5 });

    const response = await app.request(
      `/api/places/${created.id}`,
      jsonRequest("PATCH", { status: "planned", notes: "Changed my mind about the season." }),
    );
    expect(response.status).toBe(200);

    const { data } = (await response.json()) as { data: Place };
    expect(data.status).toBe("planned");
    expect(data.rating).toBeNull();
    expect(data.notes).toBe("Changed my mind about the season.");
    expect(data.createdAt).toBe(created.createdAt);
    expect(data.updatedAt).toBe(fixedNow().toISOString());
  });

  it("supports rating a visited place", async () => {
    const { app, store } = makeApp({ seed: false });
    const created = store.create({ ...sampleInput, status: "visited", rating: null });
    const response = await app.request(`/api/places/${created.id}`, jsonRequest("PATCH", { rating: 4 }));
    expect(response.status).toBe(200);
    expect(((await response.json()) as { data: Place }).data.rating).toBe(4);
  });

  it("rejects empty or invalid updates and missing ids", async () => {
    const { app, store } = makeApp({ seed: false });
    const created = store.create(sampleInput);

    const empty = await app.request(`/api/places/${created.id}`, jsonRequest("PATCH", {}));
    expect(empty.status).toBe(422);

    const invalid = await app.request(`/api/places/${created.id}`, jsonRequest("PATCH", { category: "space" }));
    expect(invalid.status).toBe(422);

    const missing = await app.request("/api/places/00000000-0000-4000-8000-000000000000", jsonRequest("PATCH", { name: "X" }));
    expect(missing.status).toBe(404);
    expect(((await missing.json()) as { error: { code: string } }).error.code).toBe("PLACE_NOT_FOUND");
  });

  it("deletes a place and returns 404 afterwards", async () => {
    const { app, store } = makeApp({ seed: false });
    const created = store.create(sampleInput);

    const deleted = await app.request(`/api/places/${created.id}`, { method: "DELETE" });
    expect(deleted.status).toBe(204);
    expect(store.count()).toBe(0);

    const again = await app.request(`/api/places/${created.id}`, { method: "DELETE" });
    expect(again.status).toBe(404);
  });
});

describe("GET /api/geocode", () => {
  it("proxies geocoding results", async () => {
    const calls: string[] = [];
    const { app } = makeApp({
      geocode: async (query) => {
        calls.push(query);
        return [{ name: "Kyoto", displayName: "Kyoto, Japan", country: "Japan", lat: 35.0116, lng: 135.7681 }];
      },
    });

    const response = await app.request("/api/geocode?q=Kyoto");
    expect(response.status).toBe(200);
    expect(calls).toEqual(["Kyoto"]);
    expect(await response.json()).toEqual({
      data: [{ name: "Kyoto", displayName: "Kyoto, Japan", country: "Japan", lat: 35.0116, lng: 135.7681 }],
    });
  });

  it("forwards the requested language to the geocoder", async () => {
    const calls: Array<[string, string]> = [];
    const { app } = makeApp({
      geocode: async (query, language) => {
        calls.push([query, language]);
        return [];
      },
    });

    const persian = await app.request("/api/geocode?q=Kyoto&lang=fa");
    expect(persian.status).toBe(200);

    const unsupported = await app.request("/api/geocode?q=Kyoto&lang=de");
    expect(unsupported.status).toBe(200);

    expect(calls).toEqual([
      ["Kyoto", "fa"],
      ["Kyoto", "en"],
    ]);
  });

  it("validates the query and handles upstream errors", async () => {
    const { app } = makeApp({
      geocode: async () => {
        throw new Error("upstream down");
      },
    });

    const tooShort = await app.request("/api/geocode?q=a");
    expect(tooShort.status).toBe(422);

    const failure = await app.request("/api/geocode?q=Kyoto");
    expect(failure.status).toBe(502);
    expect(((await failure.json()) as { error: { code: string } }).error.code).toBe("GEOCODING_UNAVAILABLE");
  });
});

describe("place photo gallery routes", () => {
  it("lists, uploads, reads and deletes photos for an owned place", async () => {
    const image: PlaceImage = {
      id: "66a000000000000000000001",
      name: "sunset.png",
      contentType: "image/png",
      size: 4,
      uploadedAt: fixedNow().toISOString(),
    };
    const bytes = Buffer.from([137, 80, 78, 71]);
    const calls: string[] = [];
    const images: PlaceImageRepository = {
      async count() { return 0; },
      async list(userId, placeId) { calls.push(`list:${userId}:${placeId}`); return [image]; },
      async upload(userId, placeId, name, contentType, data) {
        calls.push(`upload:${userId}:${placeId}:${name}:${contentType}:${data.length}`);
        return image;
      },
      async read(userId, placeId, imageId) {
        calls.push(`read:${userId}:${placeId}:${imageId}`);
        return { image, data: bytes };
      },
      async remove(userId, placeId, imageId) {
        calls.push(`remove:${userId}:${placeId}:${imageId}`);
        return true;
      },
      async removeForPlace() {},
    };
    const { app, store } = makeApp({ images });
    const place = store.list()[0]!;

    const listed = await app.request(`/api/places/${place.id}/images`);
    expect(listed.status).toBe(200);
    expect(await listed.json()).toMatchObject({ data: [image], meta: { max: 24 } });

    const form = new FormData();
    form.append("file", new File([bytes], image.name, { type: image.contentType }));
    const uploaded = await app.request(`/api/places/${place.id}/images`, { method: "POST", body: form });
    expect(uploaded.status).toBe(201);
    expect((await uploaded.json()).data).toEqual(image);

    const read = await app.request(`/api/places/${place.id}/images/${image.id}`);
    expect(read.status).toBe(200);
    expect(read.headers.get("content-type")).toBe(image.contentType);
    expect(Buffer.from(await read.arrayBuffer())).toEqual(bytes);

    const removed = await app.request(`/api/places/${place.id}/images/${image.id}`, { method: "DELETE" });
    expect(removed.status).toBe(204);
    expect(calls).toEqual([
      `list:test-user:${place.id}`,
      `upload:test-user:${place.id}:${image.name}:${image.contentType}:${bytes.length}`,
      `read:test-user:${place.id}:${image.id}`,
      `remove:test-user:${place.id}:${image.id}`,
    ]);
  });

  it("rejects unsupported image types", async () => {
    const images: PlaceImageRepository = {
      async count() { return 0; },
      async list() { return []; },
      async upload() { throw new Error("must not upload"); },
      async read() { return null; },
      async remove() { return false; },
      async removeForPlace() {},
    };
    const { app, store } = makeApp({ images });
    const place = store.list()[0]!;
    const form = new FormData();
    form.append("file", new File(["<svg></svg>"], "vector.svg", { type: "image/svg+xml" }));

    const response = await app.request(`/api/places/${place.id}/images`, { method: "POST", body: form });
    expect(response.status).toBe(422);
    expect(await response.json()).toMatchObject({ error: { code: "IMAGE_TYPE_UNSUPPORTED" } });
  });
});

describe("place video gallery routes", () => {
  it("lists, uploads, streams with range support and deletes videos for an owned place", async () => {
    const video: PlaceVideo = {
      id: "66a000000000000000000010",
      name: "sunset.mp4",
      contentType: "video/mp4",
      size: 8,
      uploadedAt: fixedNow().toISOString(),
    };
    const bytes = Buffer.from([0, 0, 0, 24, 102, 116, 121, 112]);
    const calls: string[] = [];
    const videos: PlaceVideoRepository = {
      async count() { return 0; },
      async list(userId, placeId) { calls.push(`list:${userId}:${placeId}`); return [video]; },
      async upload(userId, placeId, name, contentType, data) {
        calls.push(`upload:${userId}:${placeId}:${name}:${contentType}:${data.length}`);
        return video;
      },
      async read(userId, placeId, videoId) {
        calls.push(`read:${userId}:${placeId}:${videoId}`);
        return { video, data: bytes };
      },
      async remove(userId, placeId, videoId) {
        calls.push(`remove:${userId}:${placeId}:${videoId}`);
        return true;
      },
      async removeForPlace() {},
    };
    const { app, store } = makeApp({ videos });
    const place = store.list()[0]!;

    const listed = await app.request(`/api/places/${place.id}/videos`);
    expect(listed.status).toBe(200);
    expect(await listed.json()).toMatchObject({ data: [video], meta: { max: 12 } });

    const form = new FormData();
    form.append("file", new File([bytes], video.name, { type: video.contentType }));
    const uploaded = await app.request(`/api/places/${place.id}/videos`, { method: "POST", body: form });
    expect(uploaded.status).toBe(201);
    expect((await uploaded.json()).data).toEqual(video);

    const read = await app.request(`/api/places/${place.id}/videos/${video.id}`);
    expect(read.status).toBe(200);
    expect(read.headers.get("content-type")).toBe("video/mp4");
    expect(read.headers.get("accept-ranges")).toBe("bytes");
    expect(Buffer.from(await read.arrayBuffer())).toEqual(bytes);

    const partial = await app.request(`/api/places/${place.id}/videos/${video.id}`, {
      headers: { Range: "bytes=2-5" },
    });
    expect(partial.status).toBe(206);
    expect(partial.headers.get("content-range")).toBe("bytes 2-5/8");
    expect(Buffer.from(await partial.arrayBuffer())).toEqual(bytes.subarray(2, 6));

    const removed = await app.request(`/api/places/${place.id}/videos/${video.id}`, { method: "DELETE" });
    expect(removed.status).toBe(204);
    expect(calls).toEqual([
      `list:test-user:${place.id}`,
      `upload:test-user:${place.id}:${video.name}:${video.contentType}:${bytes.length}`,
      `read:test-user:${place.id}:${video.id}`,
      `read:test-user:${place.id}:${video.id}`,
      `remove:test-user:${place.id}:${video.id}`,
    ]);
  });

  it("rejects unsupported video types", async () => {
    const videos: PlaceVideoRepository = {
      async count() { return 0; },
      async list() { return []; },
      async upload() { throw new Error("must not upload"); },
      async read() { return null; },
      async remove() { return false; },
      async removeForPlace() {},
    };
    const { app, store } = makeApp({ videos });
    const place = store.list()[0]!;
    const form = new FormData();
    form.append("file", new File(["<svg></svg>"], "clip.avi", { type: "video/x-msvideo" }));

    const response = await app.request(`/api/places/${place.id}/videos`, { method: "POST", body: form });
    expect(response.status).toBe(422);
    expect(await response.json()).toMatchObject({ error: { code: "VIDEO_TYPE_UNSUPPORTED" } });
  });
});

describe("GET /api/stats", () => {
  it("summarises the seeded collection", async () => {
    const { app } = makeApp();
    const response = await app.request("/api/stats");
    expect(response.status).toBe(200);

    const { data } = (await response.json()) as { data: PlaceStats };
    expect(data).toMatchObject({
      total: 14,
      visited: 6,
      planned: 4,
      dreaming: 4,
      countries: 14,
      averageRating: 4.5,
    });
    expect(data.byCategory).toEqual({ city: 3, culture: 2, nature: 7, food: 2, fun: 0, stay: 0 });
  });
});

describe("trip routes", () => {
  it("creates, lists, updates and deletes chapters", async () => {
    const { app, store } = makeApp();
    const [first, second] = store.list();
    expect(first && second).toBeTruthy();

    const created = await app.request(
      "/api/trips",
      jsonRequest("POST", {
        name: "  Spring in Japan  ",
        notes: "  Cherry blossom route.  ",
        startDate: "2026-03-24",
        endDate: "2026-04-05",
        placeIds: [first!.id],
      }),
    );
    expect(created.status).toBe(201);
    expect(created.headers.get("location")).toMatch(/^\/api\/trips\//);
    const trip = ((await created.json()) as { data: Trip }).data;
    expect(trip).toMatchObject({
      name: "Spring in Japan",
      notes: "Cherry blossom route.",
      startDate: "2026-03-24",
      endDate: "2026-04-05",
      placeIds: [first!.id],
      cover: null,
      createdAt: fixedNow().toISOString(),
    });

    const listed = await app.request("/api/trips");
    expect(((await listed.json()) as TripListResponse).data).toEqual([trip]);

    const updated = await app.request(
      `/api/trips/${trip.id}`,
      jsonRequest("PATCH", { placeIds: [second!.id, first!.id], endDate: "2026-04-10" }),
    );
    expect(updated.status).toBe(200);
    expect(((await updated.json()) as { data: Trip }).data).toMatchObject({
      placeIds: [second!.id, first!.id],
      endDate: "2026-04-10",
      createdAt: trip.createdAt,
    });

    const fetched = await app.request(`/api/trips/${trip.id}`);
    expect(fetched.status).toBe(200);

    const deleted = await app.request(`/api/trips/${trip.id}`, { method: "DELETE" });
    expect(deleted.status).toBe(204);
    const missing = await app.request(`/api/trips/${trip.id}`, { method: "DELETE" });
    expect(missing.status).toBe(404);
  });

  it("validates dates, duplicate stops and unknown places", async () => {
    const { app, store } = makeApp();
    const place = store.list()[0]!;

    const badDates = await app.request(
      "/api/trips",
      jsonRequest("POST", { name: "Backwards", startDate: "2026-05-10", endDate: "2026-05-01" }),
    );
    expect(badDates.status).toBe(422);

    const duplicate = await app.request(
      "/api/trips",
      jsonRequest("POST", { name: "Loop", placeIds: [place.id, place.id] }),
    );
    expect(duplicate.status).toBe(422);

    const unknownPlace = await app.request(
      "/api/trips",
      jsonRequest("POST", { name: "Nowhere", placeIds: ["missing-place"] }),
    );
    expect(unknownPlace.status).toBe(422);
    expect(((await unknownPlace.json()) as { error: { code: string } }).error.code).toBe("TRIP_PLACE_INVALID");

    const created = await app.request(
      "/api/trips",
      jsonRequest("POST", { name: "Dated", startDate: "2026-05-10", endDate: "2026-05-12" }),
    );
    const trip = ((await created.json()) as { data: Trip }).data;
    const backwardsPatch = await app.request(
      `/api/trips/${trip.id}`,
      jsonRequest("PATCH", { endDate: "2026-05-01" }),
    );
    expect(backwardsPatch.status).toBe(422);
  });

  it("validates cover photos and clears them when the photo or place is deleted", async () => {
    const image: PlaceImage = {
      id: "66a000000000000000000009",
      name: "cover.jpg",
      contentType: "image/jpeg",
      size: 3,
      uploadedAt: fixedNow().toISOString(),
    };
    let currentImages: PlaceImage[] = [image];
    let removed = false;
    const images: PlaceImageRepository = {
      async count() { return currentImages.length; },
      async list() { return currentImages; },
      async upload() { return image; },
      async read() { return null; },
      async remove() { removed = true; currentImages = []; return true; },
      async removeForPlace() { currentImages = []; },
    };
    const { app, store } = makeApp({ images });
    const seeded = store.list();
    const place = seeded[0]!;
    const secondPlace = seeded[1]!;

    const invalidCover = await app.request(
      "/api/trips",
      jsonRequest("POST", {
        name: "Bad cover",
        placeIds: [place.id],
        cover: { placeId: secondPlace.id, imageId: image.id },
      }),
    );
    expect(invalidCover.status).toBe(422);
    expect(((await invalidCover.json()) as { error: { code: string } }).error.code).toBe("TRIP_COVER_INVALID");

    const created = await app.request(
      "/api/trips",
      jsonRequest("POST", {
        name: "Covered",
        placeIds: [place.id],
        cover: { placeId: place.id, imageId: image.id },
      }),
    );
    expect(created.status).toBe(201);
    const trip = ((await created.json()) as { data: Trip }).data;
    expect(trip.cover).toEqual({ placeId: place.id, imageId: image.id });

    const deletedImage = await app.request(`/api/places/${place.id}/images/${image.id}`, { method: "DELETE" });
    expect(deletedImage.status).toBe(204);
    expect(removed).toBe(true);
    const afterImage = ((await (await app.request(`/api/trips/${trip.id}`)).json()) as { data: Trip }).data;
    expect(afterImage.cover).toBeNull();

    currentImages = [image];
    await app.request(
      `/api/trips/${trip.id}`,
      jsonRequest("PATCH", {
        placeIds: [place.id, secondPlace.id],
        cover: { placeId: place.id, imageId: image.id },
      }),
    );
    const deletedPlace = await app.request(`/api/places/${place.id}`, { method: "DELETE" });
    expect(deletedPlace.status).toBe(204);
    const afterPlace = ((await (await app.request(`/api/trips/${trip.id}`)).json()) as { data: Trip }).data;
    expect(afterPlace.placeIds).toEqual([secondPlace.id]);
    expect(afterPlace.cover).toBeNull();
  });

  it("keeps chapters private to each user", async () => {
    const stores = new Map<string, PlaceStore>();
    const repository = {
      forUser(userId: string) {
        let store = stores.get(userId);
        if (!store) {
          store = new PlaceStore({ filePath: null, seed: false, now: fixedNow });
          stores.set(userId, store);
        }
        return store;
      },
      async ensureUser() {},
    };
    const app = createApp(repository, {
      enableLogger: false,
      getSession: async (headers) => ({ user: { id: headers.get("x-test-user") ?? "first-user" } }),
    });
    const created = await app.request("/api/trips", jsonRequest("POST", { name: "Private chapter" }));
    expect(created.status).toBe(201);
    const trip = ((await created.json()) as { data: Trip }).data;

    const secondHeaders = { "x-test-user": "second-user" };
    const list = await app.request("/api/trips", { headers: secondHeaders });
    expect(((await list.json()) as TripListResponse).data).toEqual([]);
    const read = await app.request(`/api/trips/${trip.id}`, { headers: secondHeaders });
    expect(read.status).toBe(404);
    const patch = await app.request(`/api/trips/${trip.id}`, {
      ...jsonRequest("PATCH", { name: "Stolen" }),
      headers: { "Content-Type": "application/json", ...secondHeaders },
    });
    expect(patch.status).toBe(404);
  });
});

describe("PlaceStore persistence", () => {

  it("maps legacy beach and mountain categories to nature when loading", () => {
    const directory = mkdtempSync(join(tmpdir(), "atlas-api-"));
    temporaryDirectories.push(directory);
    const filePath = join(directory, "places.json");
    const base = {
      ...sampleInput,
      createdAt: "2026-06-01T12:00:00.000Z",
      updatedAt: "2026-06-01T12:00:00.000Z",
    };
    const legacy = [
      { ...base, id: "11111111-1111-4111-8111-111111111111", category: "beach" },
      { ...base, id: "22222222-2222-4222-8222-222222222222", category: "mountain" },
    ];
    writeFileSync(filePath, JSON.stringify(legacy), "utf8");

    const store = new PlaceStore({ filePath, seed: false, now: fixedNow });
    expect(store.get("11111111-1111-4111-8111-111111111111")?.category).toBe("nature");
    expect(store.get("22222222-2222-4222-8222-222222222222")?.category).toBe("nature");
  });
  it("writes to disk and reloads existing data", () => {
    const directory = mkdtempSync(join(tmpdir(), "atlas-api-"));
    temporaryDirectories.push(directory);
    const filePath = join(directory, "nested", "places.json");

    const first = new PlaceStore({ filePath, seed: false, now: fixedNow });
    const created = first.create(sampleInput);

    const onDisk = JSON.parse(readFileSync(filePath, "utf8")) as Place[];
    expect(onDisk).toHaveLength(1);
    expect(onDisk[0]?.id).toBe(created.id);

    const second = new PlaceStore({ filePath, seed: true, now: fixedNow });
    expect(second.count()).toBe(1);
    expect(second.get(created.id)).toEqual(created);
  });
});
