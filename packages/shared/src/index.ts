import { z } from "zod";

/* -------------------------------------------------------------------------- */
/*  Categories & statuses                                                     */
/* -------------------------------------------------------------------------- */

export const CATEGORY_KEYS = [
  "city",
  "culture",
  "nature",
  "food",
  "fun",
  "stay",
] as const;

export type PlaceCategory = (typeof CATEGORY_KEYS)[number];

/** Older journals stored beaches and mountains separately; both now live under nature. */
export const LEGACY_CATEGORY_MAP = {
  beach: "nature",
  mountain: "nature",
} as const;

export type LegacyPlaceCategory = keyof typeof LEGACY_CATEGORY_MAP;

export function normalizeCategory(value: string): PlaceCategory {
  if (value in LEGACY_CATEGORY_MAP) return LEGACY_CATEGORY_MAP[value as LegacyPlaceCategory];
  return value as PlaceCategory;
}

export interface CategoryMeta {
  label: string;
  shortLabel: string;
  color: string;
  softColor: string;
  icon: "building" | "landmark" | "trees" | "utensils" | "party" | "bed";
}

export const CATEGORY_META: Record<PlaceCategory, CategoryMeta> = {
  city: {
    label: "City break",
    shortLabel: "City",
    color: "#D55B43",
    softColor: "#FBE8E2",
    icon: "building",
  },
  culture: {
    label: "Culture & history",
    shortLabel: "Culture",
    color: "#8565AC",
    softColor: "#EFE8F7",
    icon: "landmark",
  },
  nature: {
    label: "Nature & wilderness",
    shortLabel: "Nature",
    color: "#5D8A3E",
    softColor: "#E8F1DE",
    icon: "trees",
  },
  food: {
    label: "Food & drink",
    shortLabel: "Food",
    color: "#E58A2B",
    softColor: "#FCEBDD",
    icon: "utensils",
  },
  fun: {
    label: "Fun & hangouts",
    shortLabel: "Fun",
    color: "#D9468F",
    softColor: "#FBE2EF",
    icon: "party",
  },
  stay: {
    label: "Stay & lodging",
    shortLabel: "Stay",
    color: "#B06A35",
    softColor: "#F6E7D8",
    icon: "bed",
  },
};

export const STATUS_KEYS = ["dreaming", "planned", "visited"] as const;

export type PlaceStatus = (typeof STATUS_KEYS)[number];

export interface StatusMeta {
  label: string;
  verb: string;
  description: string;
}

export const STATUS_META: Record<PlaceStatus, StatusMeta> = {
  dreaming: {
    label: "Dreaming",
    verb: "Dreaming about",
    description: "A place on your someday list.",
  },
  planned: {
    label: "Planning",
    verb: "Planning",
    description: "Dates or a rough route are taking shape.",
  },
  visited: {
    label: "Visited",
    verb: "Visited",
    description: "You have been there and lived it.",
  },
};

/* -------------------------------------------------------------------------- */
/*  Schemas                                                                   */
/* -------------------------------------------------------------------------- */

export const placeCategorySchema = z.enum(CATEGORY_KEYS);
export const placeStatusSchema = z.enum(STATUS_KEYS);
export const ratingSchema = z.number().int().min(1).max(5).nullable();

export const PLACE_NOTES_MAX = 10000;

export const placeInputSchema = z
  .object({
    name: z.string().trim().min(1, "Give this place a name").max(80, "Keep the name under 80 characters"),
    country: z.string().trim().max(80, "Keep the country under 80 characters").default(""),
    category: placeCategorySchema,
    status: placeStatusSchema,
    notes: z.string().trim().max(PLACE_NOTES_MAX, "Notes can be up to 10,000 characters").default(""),
    lat: z.number().min(-90, "Latitude must be between -90 and 90").max(90, "Latitude must be between -90 and 90"),
    lng: z
      .number()
      .min(-180, "Longitude must be between -180 and 180")
      .max(180, "Longitude must be between -180 and 180"),
    rating: ratingSchema.default(null),
  })
  .strict();

export const placeUpdateSchema = z
  .object({
    name: z.string().trim().min(1, "Give this place a name").max(80, "Keep the name under 80 characters").optional(),
    country: z.string().trim().max(80, "Keep the country under 80 characters").optional(),
    category: placeCategorySchema.optional(),
    status: placeStatusSchema.optional(),
    notes: z.string().trim().max(PLACE_NOTES_MAX, "Notes can be up to 10,000 characters").optional(),
    lat: z.number().min(-90).max(90).optional(),
    lng: z.number().min(-180).max(180).optional(),
    rating: ratingSchema.optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: "Provide at least one field to update",
  });

export const profileUpdateSchema = z
  .object({
    name: z.string().trim().min(1, "Give your profile a name").max(80, "Keep the name under 80 characters"),
  })
  .strict();

export const passwordChangeSchema = z
  .object({
    currentPassword: z.string().max(128, "Current password is too long").default(""),
    newPassword: z
      .string()
      .min(8, "Choose a password with at least 8 characters")
      .max(128, "Keep the password under 128 characters"),
  })
  .strict();

export const placeSchema = z
  .object({
    id: z.uuid(),
    name: z.string(),
    country: z.string(),
    category: placeCategorySchema,
    status: placeStatusSchema,
    notes: z.string(),
    lat: z.number(),
    lng: z.number(),
    rating: ratingSchema,
    createdAt: z.iso.datetime(),
    updatedAt: z.iso.datetime(),
  })
  .strict();

/** Reads places persisted before beach/mountain were merged into nature. */
export const persistedPlaceSchema = placeSchema.extend({
  category: z
    .union([placeCategorySchema, z.enum(["beach", "mountain"])])
    .transform((value) => normalizeCategory(value)),
});

export const placeListQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
  category: placeCategorySchema.optional(),
  status: placeStatusSchema.optional(),
  country: z.string().trim().max(80).optional(),
});

export const geocodeQuerySchema = z.object({
  q: z.string().trim().min(2, "Search for at least 2 characters").max(120),
});

export const tripCoverSchema = z
  .object({
    placeId: z.string().min(1).max(80),
    imageId: z.string().min(1).max(80),
  })
  .strict();

const tripNameSchema = z.string().trim().min(1, "Give this chapter a name").max(80, "Keep the name under 80 characters");
const tripNotesSchema = z.string().trim().max(1000, "Chapter notes can be up to 1,000 characters");
const tripDateSchema = z.iso.date("Use a date in YYYY-MM-DD format").nullable();
const tripPlaceIdsSchema = z
  .array(z.string().min(1).max(80))
  .max(50, "A chapter can have up to 50 places")
  .refine((ids) => new Set(ids).size === ids.length, "Places cannot be repeated in a chapter");
const tripCoverValueSchema = tripCoverSchema.nullable();

function datesInOrder(value: { startDate?: string | null; endDate?: string | null }): boolean {
  if (!value.startDate || !value.endDate) return true;
  return value.endDate >= value.startDate;
}

export const tripInputSchema = z
  .object({
    name: tripNameSchema,
    notes: tripNotesSchema.default(""),
    startDate: tripDateSchema.default(null),
    endDate: tripDateSchema.default(null),
    placeIds: tripPlaceIdsSchema.default([]),
    cover: tripCoverValueSchema.default(null),
  })
  .strict()
  .refine(datesInOrder, {
    message: "End date must be on or after the start date",
    path: ["endDate"],
  });

export const tripUpdateSchema = z
  .object({
    name: tripNameSchema.optional(),
    notes: tripNotesSchema.optional(),
    startDate: tripDateSchema.optional(),
    endDate: tripDateSchema.optional(),
    placeIds: tripPlaceIdsSchema.optional(),
    cover: tripCoverValueSchema.optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: "Provide at least one field to update",
  })
  .refine(datesInOrder, {
    message: "End date must be on or after the start date",
    path: ["endDate"],
  });

export const tripSchema = z
  .object({
    id: z.uuid(),
    name: z.string(),
    notes: z.string(),
    startDate: z.string().nullable(),
    endDate: z.string().nullable(),
    placeIds: z.array(z.string()),
    cover: tripCoverSchema.nullable(),
    createdAt: z.iso.datetime(),
    updatedAt: z.iso.datetime(),
  })
  .strict();

export type ProfileUpdateInput = z.infer<typeof profileUpdateSchema>;
export type PasswordChangeInput = z.infer<typeof passwordChangeSchema>;
export type PlaceInput = z.infer<typeof placeInputSchema>;
export type PlaceUpdateInput = z.infer<typeof placeUpdateSchema>;
export type Place = z.infer<typeof placeSchema>;
export type PlaceListQuery = z.infer<typeof placeListQuerySchema>;
export type TripCover = z.infer<typeof tripCoverSchema>;
export type TripInput = z.infer<typeof tripInputSchema>;
export type TripUpdateInput = z.infer<typeof tripUpdateSchema>;
export type Trip = z.infer<typeof tripSchema>;

export interface PlaceListResponse {
  data: Place[];
  meta: {
    total: number;
    filtered: number;
  };
}

export interface TripListResponse {
  data: Trip[];
}

export interface PlaceStats {
  total: number;
  visited: number;
  planned: number;
  dreaming: number;
  countries: number;
  averageRating: number | null;
  byCategory: Record<PlaceCategory, number>;
  byStatus: Record<PlaceStatus, number>;
}

export interface GeocodeResult {
  name: string;
  displayName: string;
  country: string;
  lat: number;
  lng: number;
}

export interface GeocodeResponse {
  data: GeocodeResult[];
}

export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    details?: Record<string, string[]>;
  };
}

/* -------------------------------------------------------------------------- */
/*  Pure helpers                                                              */
/* -------------------------------------------------------------------------- */

export function calculateStats(places: readonly Place[]): PlaceStats {
  const byCategory = Object.fromEntries(CATEGORY_KEYS.map((key) => [key, 0])) as Record<PlaceCategory, number>;
  const byStatus = Object.fromEntries(STATUS_KEYS.map((key) => [key, 0])) as Record<PlaceStatus, number>;
  const countries = new Set<string>();
  let ratingSum = 0;
  let ratingCount = 0;

  for (const place of places) {
    byCategory[place.category] += 1;
    byStatus[place.status] += 1;

    const country = place.country.trim().toLowerCase();
    if (country) countries.add(country);

    if (place.rating !== null) {
      ratingSum += place.rating;
      ratingCount += 1;
    }
  }

  return {
    total: places.length,
    visited: byStatus.visited,
    planned: byStatus.planned,
    dreaming: byStatus.dreaming,
    countries: countries.size,
    averageRating: ratingCount > 0 ? Math.round((ratingSum / ratingCount) * 10) / 10 : null,
    byCategory,
    byStatus,
  };
}

export function normalizePlaceInput<T extends Partial<PlaceInput>>(input: T): T {
  const result = { ...input };
  if (result.status && result.status !== "visited") {
    result.rating = null;
  }
  return result;
}

/** Newest chapters first; undated chapters fall back to the most recently created. */
export function sortTrips(trips: readonly Trip[]): Trip[] {
  return [...trips].sort((a, b) => {
    if (a.startDate && b.startDate && a.startDate !== b.startDate) return b.startDate.localeCompare(a.startDate);
    if (a.startDate && !b.startDate) return -1;
    if (!a.startDate && b.startDate) return 1;
    return b.createdAt.localeCompare(a.createdAt);
  });
}

/** Inclusive length of a dated chapter, or null when either date is missing/invalid. */
export function tripDurationDays(startDate: string | null, endDate: string | null): number | null {
  if (!startDate || !endDate) return null;
  const start = Date.parse(`${startDate}T00:00:00Z`);
  const end = Date.parse(`${endDate}T00:00:00Z`);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) return null;
  return Math.round((end - start) / 86_400_000) + 1;
}

/** Great-circle distance between two coordinates in kilometres. */
export function haversineKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const toRadians = (degrees: number) => (degrees * Math.PI) / 180;
  const earthRadiusKm = 6371;
  const dLat = toRadians(b.lat - a.lat);
  const dLng = toRadians(b.lng - a.lng);
  const lat1 = toRadians(a.lat);
  const lat2 = toRadians(b.lat);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * earthRadiusKm * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Total route distance along the ordered stops of a chapter. */
export function routeDistanceKm(points: readonly { lat: number; lng: number }[]): number {
  let total = 0;
  for (let index = 1; index < points.length; index += 1) {
    total += haversineKm(points[index - 1]!, points[index]!);
  }
  return total;
}
