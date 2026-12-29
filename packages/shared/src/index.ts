import { z } from "zod";

/* -------------------------------------------------------------------------- */
/*  Categories & statuses                                                     */
/* -------------------------------------------------------------------------- */

export const CATEGORY_KEYS = [
  "beach",
  "mountain",
  "city",
  "culture",
  "nature",
  "food",
] as const;

export type PlaceCategory = (typeof CATEGORY_KEYS)[number];

export interface CategoryMeta {
  label: string;
  shortLabel: string;
  color: string;
  softColor: string;
  icon: "waves" | "mountain" | "building" | "landmark" | "trees" | "utensils";
}

export const CATEGORY_META: Record<PlaceCategory, CategoryMeta> = {
  beach: {
    label: "Beach escape",
    shortLabel: "Beach",
    color: "#D99A2B",
    softColor: "#FBF1DC",
    icon: "waves",
  },
  mountain: {
    label: "Mountain retreat",
    shortLabel: "Mountain",
    color: "#3F7D6A",
    softColor: "#E4F0EB",
    icon: "mountain",
  },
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
    color: "#C44A6A",
    softColor: "#F9E4EA",
    icon: "utensils",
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

export const placeInputSchema = z
  .object({
    name: z.string().trim().min(1, "Give this place a name").max(80, "Keep the name under 80 characters"),
    country: z.string().trim().max(80, "Keep the country under 80 characters").default(""),
    category: placeCategorySchema,
    status: placeStatusSchema,
    notes: z.string().trim().max(2000, "Notes can be up to 2,000 characters").default(""),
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
    notes: z.string().trim().max(2000, "Notes can be up to 2,000 characters").optional(),
    lat: z.number().min(-90).max(90).optional(),
    lng: z.number().min(-180).max(180).optional(),
    rating: ratingSchema.optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: "Provide at least one field to update",
  });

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

export const placeListQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
  category: placeCategorySchema.optional(),
  status: placeStatusSchema.optional(),
  country: z.string().trim().max(80).optional(),
});

export const geocodeQuerySchema = z.object({
  q: z.string().trim().min(2, "Search for at least 2 characters").max(120),
});

export type PlaceInput = z.infer<typeof placeInputSchema>;
export type PlaceUpdateInput = z.infer<typeof placeUpdateSchema>;
export type Place = z.infer<typeof placeSchema>;
export type PlaceListQuery = z.infer<typeof placeListQuerySchema>;

export interface PlaceListResponse {
  data: Place[];
  meta: {
    total: number;
    filtered: number;
  };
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
