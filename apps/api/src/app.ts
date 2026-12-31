import {
  geocodeQuerySchema,
  placeInputSchema,
  placeListQuerySchema,
  placeUpdateSchema,
  passwordChangeSchema,
  profileUpdateSchema,
  tripInputSchema,
  tripUpdateSchema,
  type ApiErrorBody,
  type GeocodeResult,
  type Place,
  type PlaceListResponse,
  type Trip,
  type TripCover,
  type TripListResponse,
} from "@atlas/shared";
import { Hono, type Context } from "hono";
import { cors } from "hono/cors";
import { logger } from "hono/logger";
import type { AtlasAuth } from "./auth.js";
import type { OAuthProviderSummary } from "./oauth.js";
import { ApiError, parseWithSchema } from "./errors.js";
import { geocodePlaces, type GeocoderOptions } from "./geocode.js";
import type { PlaceRepository, UserPlaceStore } from "./repository.js";
import { ALLOWED_IMAGE_TYPES, MAX_IMAGE_BYTES, MAX_IMAGES_PER_PLACE, type PlaceImageRepository } from "./images.js";
import {
  ALLOWED_VIDEO_TYPES,
  MAX_VIDEO_BYTES,
  MAX_VIDEOS_PER_PLACE,
  type PlaceVideoRepository,
} from "./videos.js";
import {
  ALLOWED_AVATAR_TYPES,
  MAX_AVATAR_BYTES,
  type AvatarRepository,
} from "./avatars.js";
import type { CredentialRepository } from "./credentials.js";

interface AppVariables {
  userId: string;
  userPlaces: UserPlaceStore;
}

export interface AppOptions {
  allowedOrigins?: string[];
  auth?: AtlasAuth;
  getSession?: (headers: Headers) => Promise<{ user: { id: string } } | null>;
  oauthProviders?: OAuthProviderSummary[];
  images?: PlaceImageRepository;
  videos?: PlaceVideoRepository;
  avatars?: AvatarRepository;
  credentials?: CredentialRepository;
  geocode?: (query: string, language: string) => Promise<GeocodeResult[]>;
  enableLogger?: boolean;
  geocodeOptions?: GeocoderOptions;
}

const FILTER_KEYS = ["q", "category", "status", "country"] as const;

async function readJsonBody(c: Context): Promise<unknown> {
  try {
    return await c.req.json();
  } catch {
    throw new ApiError(400, "INVALID_JSON", "Request body must be valid JSON.");
  }
}

function requireId(c: Context): string {
  const id = c.req.param("id");
  if (!id) throw new ApiError(400, "MISSING_ID", "A place id is required.");
  return id;
}

async function findPlaceOrThrow(store: UserPlaceStore, id: string): Promise<Place> {
  const place = await store.get(id);
  if (!place) throw new ApiError(404, "PLACE_NOT_FOUND", "We couldn't find that place. It may have been removed.");
  return place;
}

async function findTripOrThrow(store: UserPlaceStore, id: string): Promise<Trip> {
  const trip = await store.getTrip(id);
  if (!trip) throw new ApiError(404, "TRIP_NOT_FOUND", "We couldn't find that chapter. It may have been removed.");
  return trip;
}

async function assertTripPlaces(store: UserPlaceStore, placeIds: string[]): Promise<void> {
  const found = await Promise.all(placeIds.map((placeId) => store.get(placeId)));
  if (found.some((place) => !place)) {
    throw new ApiError(422, "TRIP_PLACE_INVALID", "One of the selected places is no longer available.");
  }
}

async function assertTripCover(
  images: PlaceImageRepository | undefined,
  userId: string,
  cover: TripCover | null,
  placeIds: string[],
): Promise<void> {
  if (!cover) return;
  if (!placeIds.includes(cover.placeId) || !images) {
    throw new ApiError(422, "TRIP_COVER_INVALID", "That cover photo is no longer available. Pick another one.");
  }
  const photos = await images.list(userId, cover.placeId);
  if (!photos.some((photo) => photo.id === cover.imageId)) {
    throw new ApiError(422, "TRIP_COVER_INVALID", "That cover photo is no longer available. Pick another one.");
  }
}

/** Serves stored photo/video bytes with private caching and single-range support for seekable playback. */
function mediaResponse(
  c: Context,
  media: { name: string; contentType: string },
  data: Buffer,
): Response {
  const headers = {
    "Content-Type": media.contentType,
    "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(media.name)}`,
    "Cache-Control": "private, max-age=3600",
    "X-Content-Type-Options": "nosniff",
    "Cross-Origin-Resource-Policy": "same-origin",
    "Accept-Ranges": "bytes",
  };
  const range = c.req.header("range")?.trim();
  if (range) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(range);
    if (!match || (match[1] === "" && match[2] === "")) {
      return c.body(new Uint8Array(), 416, { ...headers, "Content-Range": `bytes */${data.length}` });
    }
    let start: number;
    let end: number;
    if (match[1] === "") {
      const suffixLength = Number(match[2]);
      if (!Number.isFinite(suffixLength) || suffixLength <= 0) {
        return c.body(new Uint8Array(), 416, { ...headers, "Content-Range": `bytes */${data.length}` });
      }
      start = Math.max(0, data.length - suffixLength);
      end = data.length - 1;
    } else {
      start = Number(match[1]);
      end = match[2] === "" ? data.length - 1 : Math.min(Number(match[2]), data.length - 1);
      if (!Number.isFinite(start) || !Number.isFinite(end) || start > end || start >= data.length) {
        return c.body(new Uint8Array(), 416, { ...headers, "Content-Range": `bytes */${data.length}` });
      }
    }
    const chunk = data.subarray(start, end + 1);
    return c.body(new Uint8Array(chunk), 206, {
      ...headers,
      "Content-Range": `bytes ${start}-${end}/${data.length}`,
      "Content-Length": String(chunk.length),
    });
  }
  return c.body(new Uint8Array(data), 200, { ...headers, "Content-Length": String(data.length) });
}

interface SessionUser {
  id: string;
  name: string;
  email: string;
  image?: string | null;
}

function publicUser(user: SessionUser, hasPassword: boolean) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    image: user.image ?? null,
    hasPassword,
  };
}

async function userHasPassword(options: AppOptions, userId: string): Promise<boolean> {
  if (!options.credentials) return false;
  return options.credentials.hasPassword(userId);
}

/** Maps Better Auth password errors onto Atlas API errors. */
function passwordError(error: unknown): unknown {
  const code = error && typeof error === "object" && "body" in error
    ? (error as { body?: { code?: string; message?: string } }).body?.code
    : undefined;
  if (code === "INVALID_PASSWORD") {
    return new ApiError(400, "INVALID_PASSWORD", "Your current password is incorrect.");
  }
  if (code === "PASSWORD_TOO_SHORT") {
    return new ApiError(422, "PASSWORD_TOO_SHORT", "Choose a password with at least 8 characters.");
  }
  if (code === "PASSWORD_TOO_LONG") {
    return new ApiError(422, "PASSWORD_TOO_LONG", "Keep the password under 128 characters.");
  }
  if (code === "CREDENTIAL_ACCOUNT_NOT_FOUND") {
    return new ApiError(400, "CREDENTIAL_ACCOUNT_NOT_FOUND", "This account does not have a password yet.");
  }
  if (code === "PASSWORD_ALREADY_SET") {
    return new ApiError(409, "PASSWORD_ALREADY_SET", "This account already has a password.");
  }
  return error;
}

async function requireSessionUser(options: AppOptions, headers: Headers): Promise<SessionUser> {
  if (!options.auth) throw new ApiError(503, "AUTH_UNAVAILABLE", "Account service is not configured.");
  const session = await options.auth.api.getSession({ headers });
  if (!session?.user) throw new ApiError(401, "UNAUTHORIZED", "Please sign in to view your atlas.");
  return session.user as SessionUser;
}

export function createApp(repository: PlaceRepository, options: AppOptions = {}) {
  const app = new Hono<{ Variables: AppVariables }>();
  const allowedOrigins = options.allowedOrigins ?? (process.env.WEB_ORIGIN ?? "http://localhost:3000").split(",").map((origin) => origin.trim());
  const geocoder =
    options.geocode ??
    ((query: string, language: string) => geocodePlaces(query, { ...options.geocodeOptions, language }));

  if (options.enableLogger ?? process.env.NODE_ENV !== "test") {
    app.use("*", logger());
  }

  app.use(
    "/api/*",
    cors({
      origin: (origin) => (allowedOrigins.includes(origin) ? origin : (allowedOrigins[0] ?? "")),
      allowMethods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
      allowHeaders: ["Content-Type"],
      credentials: true,
      maxAge: 86400,
    }),
  );

  app.use("/api/*", async (c, next) => {
    const path = c.req.path;
    if (path.startsWith("/api/auth/") || path === "/api/geocode" || c.req.method === "OPTIONS") return next();

    const resolveSession = options.getSession ?? (options.auth ? async (headers: Headers) => options.auth!.api.getSession({ headers }) : null);
    if (!resolveSession) throw new ApiError(503, "AUTH_UNAVAILABLE", "Account service is not configured.");
    const session = await resolveSession(c.req.raw.headers);
    if (!session?.user?.id) throw new ApiError(401, "UNAUTHORIZED", "Please sign in to view your atlas.");

    await repository.ensureUser(session.user.id);
    c.set("userId", session.user.id);
    c.set("userPlaces", repository.forUser(session.user.id));
    return next();
  });

  app.get("/api/auth/providers", (c) => c.json({ providers: options.oauthProviders ?? [] }));

  app.on(["GET", "POST"], "/api/auth/*", (c) => {
    if (!options.auth) throw new ApiError(503, "AUTH_UNAVAILABLE", "Account service is not configured.");
    return options.auth.handler(c.req.raw);
  });

  app.get("/api/profile", async (c) => {
    const user = await requireSessionUser(options, c.req.raw.headers);
    const hasPassword = await userHasPassword(options, user.id);
    return c.json({ data: publicUser(user, hasPassword) });
  });

  app.patch("/api/profile", async (c) => {
    const input = parseWithSchema(profileUpdateSchema, await readJsonBody(c));
    await requireSessionUser(options, c.req.raw.headers);
    await options.auth!.api.updateUser({ headers: c.req.raw.headers, body: { name: input.name } });
    const user = await requireSessionUser(options, c.req.raw.headers);
    const hasPassword = await userHasPassword(options, user.id);
    return c.json({ data: publicUser(user, hasPassword) });
  });

  app.post("/api/profile/password", async (c) => {
    const user = await requireSessionUser(options, c.req.raw.headers);
    const input = parseWithSchema(passwordChangeSchema, await readJsonBody(c));
    const hasPassword = await userHasPassword(options, user.id);
    if (hasPassword && input.currentPassword.trim().length === 0) {
      throw new ApiError(422, "CURRENT_PASSWORD_REQUIRED", "Enter your current password.");
    }
    try {
      if (hasPassword) {
        await options.auth!.api.changePassword({
          headers: c.req.raw.headers,
          body: {
            currentPassword: input.currentPassword,
            newPassword: input.newPassword,
            revokeOtherSessions: false,
          },
        });
      } else {
        await options.auth!.api.setPassword({
          headers: c.req.raw.headers,
          body: { newPassword: input.newPassword },
        });
      }
    } catch (error) {
      throw passwordError(error);
    }
    return c.json({ data: publicUser(user, true) });
  });

  app.post("/api/profile/avatar", async (c) => {
    await requireSessionUser(options, c.req.raw.headers);
    if (!options.avatars) throw new ApiError(503, "AVATAR_STORAGE_UNAVAILABLE", "Avatar storage is not configured.");

    const contentLength = Number(c.req.header("content-length"));
    if (Number.isFinite(contentLength) && contentLength > MAX_AVATAR_BYTES + 64 * 1024) {
      throw new ApiError(413, "AVATAR_TOO_LARGE", "Profile photos must be 8 MB or smaller.");
    }

    let form: FormData;
    try {
      form = await c.req.formData();
    } catch {
      throw new ApiError(400, "INVALID_AVATAR_UPLOAD", "Choose an image file to upload.");
    }

    const file = form.get("file");
    if (!file || typeof file === "string" || file.size === 0) {
      throw new ApiError(422, "AVATAR_REQUIRED", "Choose an image file to upload.");
    }
    if (!ALLOWED_AVATAR_TYPES.has(file.type)) {
      throw new ApiError(422, "AVATAR_TYPE_UNSUPPORTED", "Use a JPEG, PNG, GIF, WebP or AVIF image.");
    }
    if (file.size > MAX_AVATAR_BYTES) {
      throw new ApiError(413, "AVATAR_TOO_LARGE", "Profile photos must be 8 MB or smaller.");
    }

    const userId = c.get("userId");
    const data = Buffer.from(await file.arrayBuffer());
    const avatar = await options.avatars.upload(userId, file.name, file.type, data);
    const image = `/api/profile/avatar/${avatar.id}`;
    try {
      await options.auth!.api.updateUser({ headers: c.req.raw.headers, body: { image } });
    } catch (error) {
      await options.avatars.removeForUser(userId, avatar.id).catch(() => undefined);
      throw error;
    }
    await options.avatars.removeForUser(userId, avatar.id).catch((error) => {
      // A stale previous avatar is harmless; the current image URL points to the new file.
      console.error("[avatars] Could not remove previous profile photos:", error);
    });
    const user = await requireSessionUser(options, c.req.raw.headers);
    const hasPassword = await userHasPassword(options, user.id);
    return c.json({ data: publicUser(user, hasPassword) }, 201);
  });

  app.get("/api/profile/avatar/:avatarId", async (c) => {
    if (!options.avatars) throw new ApiError(503, "AVATAR_STORAGE_UNAVAILABLE", "Avatar storage is not configured.");
    const avatar = await options.avatars.read(c.get("userId"), c.req.param("avatarId"));
    if (!avatar) throw new ApiError(404, "AVATAR_NOT_FOUND", "We couldn't find that profile photo.");
    return mediaResponse(c, avatar.avatar, avatar.data);
  });

  app.delete("/api/profile/avatar", async (c) => {
    await requireSessionUser(options, c.req.raw.headers);
    if (!options.avatars) throw new ApiError(503, "AVATAR_STORAGE_UNAVAILABLE", "Avatar storage is not configured.");
    await options.avatars.removeForUser(c.get("userId"));
    await options.auth!.api.updateUser({ headers: c.req.raw.headers, body: { image: null } });
    const user = await requireSessionUser(options, c.req.raw.headers);
    const hasPassword = await userHasPassword(options, user.id);
    return c.json({ data: publicUser(user, hasPassword) });
  });

  app.get(
    "/",
    (c) =>
      c.json({
        name: "Atlas API",
        version: "0.1.0",
        description: "A private travel journal for every Atlas account.",
        endpoints: [
          "GET /health",
          "POST /api/auth/sign-up/email",
          "POST /api/auth/sign-in/email",
          "POST /api/auth/sign-in/social (OAuth2)",
          "GET /api/auth/callback/:provider",
          "GET /api/auth/providers",
          "GET /api/auth/get-session",
          "POST /api/auth/sign-out",
          "GET /api/profile (requires an account)",
          "PATCH /api/profile (requires an account)",
          "POST /api/profile/password (requires an account)",
          "POST /api/profile/avatar (requires an account)",
          "GET /api/profile/avatar/:avatarId (requires an account)",
          "DELETE /api/profile/avatar (requires an account)",
          "GET /api/places (requires an account)",
          "POST /api/places (requires an account)",
          "GET /api/places/:id (requires an account)",
          "PATCH /api/places/:id (requires an account)",
          "DELETE /api/places/:id (requires an account)",
          "GET /api/places/:id/images (requires an account)",
          "POST /api/places/:id/images (requires an account)",
          "GET /api/places/:id/images/:imageId (requires an account)",
          "DELETE /api/places/:id/images/:imageId (requires an account)",
          "GET /api/places/:id/videos (requires an account)",
          "POST /api/places/:id/videos (requires an account)",
          "GET /api/places/:id/videos/:videoId (requires an account)",
          "DELETE /api/places/:id/videos/:videoId (requires an account)",
          "GET /api/trips (requires an account)",
          "POST /api/trips (requires an account)",
          "GET /api/trips/:id (requires an account)",
          "PATCH /api/trips/:id (requires an account)",
          "DELETE /api/trips/:id (requires an account)",
          "GET /api/stats (requires an account)",
          "GET /api/geocode?q=&lang=en|fa",
        ],
      }),
  );

  app.get("/health", (c) => c.json({ status: "ok", uptime: Math.round(process.uptime()) }));

  app.get("/api/places", async (c) => {
    const raw = c.req.query();
    const filterInput: Record<string, string> = {};
    for (const key of FILTER_KEYS) {
      const value = raw[key];
      if (value !== undefined && value !== "") filterInput[key] = value;
    }

    const filters = parseWithSchema(placeListQuerySchema, filterInput);
    const store = c.get("userPlaces");
    const data = await store.list(filters);
    const total = await store.count();
    const body: PlaceListResponse = { data, meta: { total, filtered: data.length } };
    return c.json(body);
  });

  app.post("/api/places", async (c) => {
    const input = parseWithSchema(placeInputSchema, await readJsonBody(c));
    const place = await c.get("userPlaces").create(input);
    c.header("Location", `/api/places/${place.id}`);
    return c.json({ data: place }, 201);
  });

  app.get("/api/places/:id/images", async (c) => {
    const place = await findPlaceOrThrow(c.get("userPlaces"), requireId(c));
    if (!options.images) throw new ApiError(503, "IMAGE_STORAGE_UNAVAILABLE", "Photo storage is not configured.");
    const data = await options.images.list(c.get("userId"), place.id);
    return c.json({ data, meta: { max: MAX_IMAGES_PER_PLACE } });
  });

  app.post("/api/places/:id/images", async (c) => {
    const place = await findPlaceOrThrow(c.get("userPlaces"), requireId(c));
    if (!options.images) throw new ApiError(503, "IMAGE_STORAGE_UNAVAILABLE", "Photo storage is not configured.");

    const contentLength = Number(c.req.header("content-length"));
    if (Number.isFinite(contentLength) && contentLength > MAX_IMAGE_BYTES + 64 * 1024) {
      throw new ApiError(413, "IMAGE_TOO_LARGE", "Each photo must be 8 MB or smaller.");
    }

    let form: FormData;
    try {
      form = await c.req.formData();
    } catch {
      throw new ApiError(400, "INVALID_IMAGE_UPLOAD", "Choose an image file to upload.");
    }

    const file = form.get("file");
    if (!file || typeof file === "string" || file.size === 0) {
      throw new ApiError(422, "IMAGE_REQUIRED", "Choose an image file to upload.");
    }
    if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
      throw new ApiError(422, "IMAGE_TYPE_UNSUPPORTED", "Use a JPEG, PNG, GIF, WebP or AVIF image.");
    }
    if (file.size > MAX_IMAGE_BYTES) {
      throw new ApiError(413, "IMAGE_TOO_LARGE", "Each photo must be 8 MB or smaller.");
    }

    const userId = c.get("userId");
    if ((await options.images.count(userId, place.id)) >= MAX_IMAGES_PER_PLACE) {
      throw new ApiError(409, "IMAGE_LIMIT_REACHED", `A place can have at most ${MAX_IMAGES_PER_PLACE} photos.`);
    }

    const data = Buffer.from(await file.arrayBuffer());
    const image = await options.images.upload(userId, place.id, file.name, file.type, data);
    return c.json({ data: image }, 201);
  });

  app.get("/api/places/:id/images/:imageId", async (c) => {
    const place = await findPlaceOrThrow(c.get("userPlaces"), requireId(c));
    if (!options.images) throw new ApiError(503, "IMAGE_STORAGE_UNAVAILABLE", "Photo storage is not configured.");
    const image = await options.images.read(c.get("userId"), place.id, c.req.param("imageId"));
    if (!image) throw new ApiError(404, "IMAGE_NOT_FOUND", "We couldn't find that photo.");
    return mediaResponse(c, image.image, image.data);
  });

  app.delete("/api/places/:id/images/:imageId", async (c) => {
    const place = await findPlaceOrThrow(c.get("userPlaces"), requireId(c));
    if (!options.images) throw new ApiError(503, "IMAGE_STORAGE_UNAVAILABLE", "Photo storage is not configured.");
    const imageId = c.req.param("imageId");
    const removed = await options.images.remove(c.get("userId"), place.id, imageId);
    if (!removed) throw new ApiError(404, "IMAGE_NOT_FOUND", "We couldn't find that photo.");
    try {
      await c.get("userPlaces").clearTripCoverImage(place.id, imageId);
    } catch (error) {
      // The photo is already gone; a stale chapter cover is ignored until it is next edited.
      console.error("[trips] Could not clear deleted photo from chapter covers:", error);
    }
    return c.body(null, 204);
  });

  app.get("/api/places/:id/videos", async (c) => {
    const place = await findPlaceOrThrow(c.get("userPlaces"), requireId(c));
    if (!options.videos) throw new ApiError(503, "VIDEO_STORAGE_UNAVAILABLE", "Video storage is not configured.");
    const data = await options.videos.list(c.get("userId"), place.id);
    return c.json({ data, meta: { max: MAX_VIDEOS_PER_PLACE } });
  });

  app.post("/api/places/:id/videos", async (c) => {
    const place = await findPlaceOrThrow(c.get("userPlaces"), requireId(c));
    if (!options.videos) throw new ApiError(503, "VIDEO_STORAGE_UNAVAILABLE", "Video storage is not configured.");

    const contentLength = Number(c.req.header("content-length"));
    if (Number.isFinite(contentLength) && contentLength > MAX_VIDEO_BYTES + 64 * 1024) {
      throw new ApiError(413, "VIDEO_TOO_LARGE", "Each video must be 100 MB or smaller.");
    }

    let form: FormData;
    try {
      form = await c.req.formData();
    } catch {
      throw new ApiError(400, "INVALID_VIDEO_UPLOAD", "Choose a video file to upload.");
    }

    const file = form.get("file");
    if (!file || typeof file === "string" || file.size === 0) {
      throw new ApiError(422, "VIDEO_REQUIRED", "Choose a video file to upload.");
    }
    if (!ALLOWED_VIDEO_TYPES.has(file.type)) {
      throw new ApiError(422, "VIDEO_TYPE_UNSUPPORTED", "Use an MP4, WebM, MOV or OGG video.");
    }
    if (file.size > MAX_VIDEO_BYTES) {
      throw new ApiError(413, "VIDEO_TOO_LARGE", "Each video must be 100 MB or smaller.");
    }

    const userId = c.get("userId");
    if ((await options.videos.count(userId, place.id)) >= MAX_VIDEOS_PER_PLACE) {
      throw new ApiError(409, "VIDEO_LIMIT_REACHED", `A place can have at most ${MAX_VIDEOS_PER_PLACE} videos.`);
    }

    const data = Buffer.from(await file.arrayBuffer());
    const video = await options.videos.upload(userId, place.id, file.name, file.type, data);
    return c.json({ data: video }, 201);
  });

  app.get("/api/places/:id/videos/:videoId", async (c) => {
    const place = await findPlaceOrThrow(c.get("userPlaces"), requireId(c));
    if (!options.videos) throw new ApiError(503, "VIDEO_STORAGE_UNAVAILABLE", "Video storage is not configured.");
    const video = await options.videos.read(c.get("userId"), place.id, c.req.param("videoId"));
    if (!video) throw new ApiError(404, "VIDEO_NOT_FOUND", "We couldn't find that video.");
    return mediaResponse(c, video.video, video.data);
  });

  app.delete("/api/places/:id/videos/:videoId", async (c) => {
    const place = await findPlaceOrThrow(c.get("userPlaces"), requireId(c));
    if (!options.videos) throw new ApiError(503, "VIDEO_STORAGE_UNAVAILABLE", "Video storage is not configured.");
    const removed = await options.videos.remove(c.get("userId"), place.id, c.req.param("videoId"));
    if (!removed) throw new ApiError(404, "VIDEO_NOT_FOUND", "We couldn't find that video.");
    return c.body(null, 204);
  });

  app.get("/api/places/:id", async (c) => {
    const place = await findPlaceOrThrow(c.get("userPlaces"), requireId(c));
    return c.json({ data: place });
  });

  app.patch("/api/places/:id", async (c) => {
    const id = requireId(c);
    const store = c.get("userPlaces");
    const existing = await findPlaceOrThrow(store, id);
    const patch = parseWithSchema(placeUpdateSchema, await readJsonBody(c));
    await store.update(id, patch);
    return c.json({ data: await store.get(existing.id) });
  });

  app.delete("/api/places/:id", async (c) => {
    const id = requireId(c);
    const removed = await c.get("userPlaces").remove(id);
    if (!removed) throw new ApiError(404, "PLACE_NOT_FOUND", "We couldn't find that place. It may have been removed.");
    try {
      await options.images?.removeForPlace(c.get("userId"), id);
    } catch (error) {
      // Preserve the successful place deletion; an orphaned photo is not visible without its place.
      console.error("[images] Could not clean up photos for deleted place:", error);
    }
    try {
      await options.videos?.removeForPlace(c.get("userId"), id);
    } catch (error) {
      // Preserve the successful place deletion; an orphaned video is not visible without its place.
      console.error("[videos] Could not clean up videos for deleted place:", error);
    }
    return c.body(null, 204);
  });

  app.get("/api/trips", async (c) => {
    const data = await c.get("userPlaces").listTrips();
    const body: TripListResponse = { data };
    return c.json(body);
  });

  app.post("/api/trips", async (c) => {
    const store = c.get("userPlaces");
    const input = parseWithSchema(tripInputSchema, await readJsonBody(c));
    await assertTripPlaces(store, input.placeIds);
    await assertTripCover(options.images, c.get("userId"), input.cover, input.placeIds);
    const trip = await store.createTrip(input);
    c.header("Location", `/api/trips/${trip.id}`);
    return c.json({ data: trip }, 201);
  });

  app.get("/api/trips/:id", async (c) => {
    const trip = await findTripOrThrow(c.get("userPlaces"), requireId(c));
    return c.json({ data: trip });
  });

  app.patch("/api/trips/:id", async (c) => {
    const store = c.get("userPlaces");
    const existing = await findTripOrThrow(store, requireId(c));
    const patch = parseWithSchema(tripUpdateSchema, await readJsonBody(c));
    const placeIds = patch.placeIds ?? existing.placeIds;
    if (patch.placeIds) await assertTripPlaces(store, patch.placeIds);
    if (patch.cover !== undefined) {
      await assertTripCover(options.images, c.get("userId"), patch.cover, placeIds);
    }
    const startDate = patch.startDate !== undefined ? patch.startDate : existing.startDate;
    const endDate = patch.endDate !== undefined ? patch.endDate : existing.endDate;
    if (startDate && endDate && endDate < startDate) {
      throw new ApiError(422, "VALIDATION_ERROR", "Please check the highlighted fields.", {
        endDate: ["End date must be on or after the start date"],
      });
    }
    const updated = await store.updateTrip(existing.id, patch);
    if (!updated) throw new ApiError(404, "TRIP_NOT_FOUND", "We couldn't find that chapter. It may have been removed.");
    return c.json({ data: updated });
  });

  app.delete("/api/trips/:id", async (c) => {
    const removed = await c.get("userPlaces").removeTrip(requireId(c));
    if (!removed) throw new ApiError(404, "TRIP_NOT_FOUND", "We couldn't find that chapter. It may have been removed.");
    return c.body(null, 204);
  });

  app.get("/api/stats", async (c) => c.json({ data: await c.get("userPlaces").stats() }));

  app.get("/api/geocode", async (c) => {
    const query = parseWithSchema(geocodeQuerySchema, { q: c.req.query("q") ?? "" });
    const language = c.req.query("lang") === "fa" ? "fa" : "en";
    try {
      const results = await geocoder(query.q, language);
      return c.json({ data: results });
    } catch (error) {
      console.error("[geocode]", error);
      throw new ApiError(502, "GEOCODING_UNAVAILABLE", "Place search is taking a nap. You can still drop a pin on the map.");
    }
  });

  app.notFound((c) => {
    const body: ApiErrorBody = {
      error: { code: "NOT_FOUND", message: "That route doesn't exist on this map." },
    };
    return c.json(body, 404);
  });

  app.onError((error, c) => {
    if (error instanceof ApiError) {
      const body: ApiErrorBody = {
        error: { code: error.code, message: error.message, ...(error.details ? { details: error.details } : {}) },
      };
      return c.json(body, error.status);
    }

    console.error("[api] Unhandled error:", error);
    const body: ApiErrorBody = {
      error: { code: "INTERNAL_ERROR", message: "Something went wrong on our side. Please try again." },
    };
    return c.json(body, 500);
  });

  return app;
}

export type AtlasApp = ReturnType<typeof createApp>;
