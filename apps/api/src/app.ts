import {
  geocodeQuerySchema,
  placeInputSchema,
  placeListQuerySchema,
  placeUpdateSchema,
  type ApiErrorBody,
  type GeocodeResult,
  type Place,
  type PlaceListResponse,
} from "@atlas/shared";
import { Hono, type Context } from "hono";
import { cors } from "hono/cors";
import { logger } from "hono/logger";
import { ApiError, parseWithSchema } from "./errors.js";
import { geocodePlaces, type GeocoderOptions } from "./geocode.js";
import type { PlaceStore } from "./store.js";

export interface AppOptions {
  allowedOrigins?: string[];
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

function findPlaceOrThrow(store: PlaceStore, id: string): Place {
  const place = store.get(id);
  if (!place) throw new ApiError(404, "PLACE_NOT_FOUND", "We couldn't find that place. It may have been removed.");
  return place;
}

export function createApp(store: PlaceStore, options: AppOptions = {}) {
  const app = new Hono();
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
      maxAge: 86400,
    }),
  );

  app.get("/", (c) =>
    c.json({
      name: "Atlas API",
      version: "0.1.0",
      description: "A small REST API for the places you dream about, plan, and remember.",
      endpoints: [
        "GET /health",
        "GET /api/places",
        "POST /api/places",
        "GET /api/places/:id",
        "PATCH /api/places/:id",
        "DELETE /api/places/:id",
        "GET /api/stats",
        "GET /api/geocode?q=&lang=en|fa",
      ],
    }),
  );

  app.get("/health", (c) =>
    c.json({
      status: "ok",
      places: store.count(),
      uptime: Math.round(process.uptime()),
    }),
  );

  app.get("/api/places", (c) => {
    const raw = c.req.query();
    const filterInput: Record<string, string> = {};
    for (const key of FILTER_KEYS) {
      const value = raw[key];
      if (value !== undefined && value !== "") filterInput[key] = value;
    }

    const filters = parseWithSchema(placeListQuerySchema, filterInput);
    const data = store.list(filters);
    const body: PlaceListResponse = {
      data,
      meta: { total: store.count(), filtered: data.length },
    };
    return c.json(body);
  });

  app.post("/api/places", async (c) => {
    const input = parseWithSchema(placeInputSchema, await readJsonBody(c));
    const place = store.create(input);
    c.header("Location", `/api/places/${place.id}`);
    return c.json({ data: place }, 201);
  });

  app.get("/api/places/:id", (c) => {
    const place = findPlaceOrThrow(store, requireId(c));
    return c.json({ data: place });
  });

  app.patch("/api/places/:id", async (c) => {
    const id = requireId(c);
    findPlaceOrThrow(store, id);
    const patch = parseWithSchema(placeUpdateSchema, await readJsonBody(c));
    const updated = findPlaceOrThrow(store, id);
    store.update(id, patch);
    return c.json({ data: store.get(updated.id) });
  });

  app.delete("/api/places/:id", (c) => {
    const id = requireId(c);
    const removed = store.remove(id);
    if (!removed) throw new ApiError(404, "PLACE_NOT_FOUND", "We couldn't find that place. It may have been removed.");
    return c.body(null, 204);
  });

  app.get("/api/stats", (c) => c.json({ data: store.stats() }));

  app.get("/api/geocode", async (c) => {
    const query = parseWithSchema(geocodeQuerySchema, { q: c.req.query("q") ?? "" });
    // Only the two UI languages are supported; anything else falls back to English.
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
