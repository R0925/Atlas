import type { AuthUser } from "./auth";
import type {
  GeocodeResponse,
  GeocodeResult,
  Place,
  PlaceInput,
  PlaceListResponse,
  PlaceStats,
  PlaceUpdateInput,
  Trip,
  TripInput,
  TripListResponse,
  TripUpdateInput,
} from "@atlas/shared";

const API_BASE = (process.env.NEXT_PUBLIC_API_BASE ?? "/backend").replace(/\/$/, "");
export const MAX_PLACE_IMAGES = 24;
export const MAX_PLACE_VIDEOS = 12;

export interface PlaceImage {
  id: string;
  name: string;
  contentType: string;
  size: number;
  uploadedAt: string;
}

export type PlaceVideo = PlaceImage;

export class ApiClientError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: Record<string, string[]>;

  constructor(message: string, status: number, code: string, details?: Record<string, string[]>) {
    super(message);
    this.name = "ApiClientError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

interface RequestOptions extends Omit<RequestInit, "body"> {
  body?: unknown;
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { body, headers, ...rest } = options;
  const formDataBody = typeof FormData !== "undefined" && body instanceof FormData;

  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...rest,
      credentials: "include",
      headers: {
        Accept: "application/json",
        ...(body !== undefined && !formDataBody ? { "Content-Type": "application/json" } : {}),
        ...headers,
      },
      ...(body !== undefined ? { body: formDataBody ? (body as FormData) : JSON.stringify(body) } : {}),
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    throw new ApiClientError("We couldn't reach the Atlas server. Check your connection and try again.", 0, "NETWORK_ERROR");
  }

  if (response.status === 204) return undefined as T;

  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    // Non-JSON response, handled below.
  }

  if (!response.ok) {
    const errorBody = (payload as { error?: { message?: string; code?: string; details?: Record<string, string[]> } } | null)
      ?.error;
    throw new ApiClientError(
      errorBody?.message ?? "Something went wrong. Please try again.",
      response.status,
      errorBody?.code ?? "UNKNOWN_ERROR",
      errorBody?.details,
    );
  }

  return payload as T;
}

export async function fetchPlaces(): Promise<Place[]> {
  const response = await request<PlaceListResponse>("/api/places");
  return response.data;
}

export async function fetchStats(): Promise<PlaceStats> {
  const response = await request<{ data: PlaceStats }>("/api/stats");
  return response.data;
}

export async function createPlace(input: PlaceInput): Promise<Place> {
  const response = await request<{ data: Place }>("/api/places", { method: "POST", body: input });
  return response.data;
}

export async function updatePlace(id: string, patch: PlaceUpdateInput): Promise<Place> {
  const response = await request<{ data: Place }>(`/api/places/${id}`, { method: "PATCH", body: patch });
  return response.data;
}

export async function deletePlace(id: string): Promise<void> {
  await request<void>(`/api/places/${id}`, { method: "DELETE" });
}

export async function fetchTrips(): Promise<Trip[]> {
  const response = await request<TripListResponse>("/api/trips");
  return response.data;
}

export async function createTrip(input: TripInput): Promise<Trip> {
  const response = await request<{ data: Trip }>("/api/trips", { method: "POST", body: input });
  return response.data;
}

export async function updateTrip(id: string, patch: TripUpdateInput): Promise<Trip> {
  const response = await request<{ data: Trip }>(`/api/trips/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: patch,
  });
  return response.data;
}

export async function deleteTrip(id: string): Promise<void> {
  await request<void>(`/api/trips/${encodeURIComponent(id)}`, { method: "DELETE" });
}

export async function geocodePlaces(query: string, signal?: AbortSignal, locale?: string): Promise<GeocodeResult[]> {
  const lang = locale ? `&lang=${encodeURIComponent(locale)}` : "";
  const response = await request<GeocodeResponse>(`/api/geocode?q=${encodeURIComponent(query)}${lang}`, { signal });
  return response.data;
}

export async function fetchPlaceImages(placeId: string): Promise<PlaceImage[]> {
  const response = await request<{ data: PlaceImage[] }>(`/api/places/${encodeURIComponent(placeId)}/images`);
  return response.data;
}

export function placeImageUrl(placeId: string, imageId: string): string {
  return `${API_BASE}/api/places/${encodeURIComponent(placeId)}/images/${encodeURIComponent(imageId)}`;
}

export async function uploadPlaceImage(placeId: string, file: File): Promise<PlaceImage> {
  const body = new FormData();
  body.append("file", file);
  const response = await request<{ data: PlaceImage }>(`/api/places/${encodeURIComponent(placeId)}/images`, {
    method: "POST",
    body,
  });
  return response.data;
}

export async function deletePlaceImage(placeId: string, imageId: string): Promise<void> {
  await request<void>(
    `/api/places/${encodeURIComponent(placeId)}/images/${encodeURIComponent(imageId)}`,
    { method: "DELETE" },
  );
}

export async function fetchPlaceVideos(placeId: string): Promise<PlaceVideo[]> {
  const response = await request<{ data: PlaceVideo[] }>(`/api/places/${encodeURIComponent(placeId)}/videos`);
  return response.data;
}

export function placeVideoUrl(placeId: string, videoId: string): string {
  return `${API_BASE}/api/places/${encodeURIComponent(placeId)}/videos/${encodeURIComponent(videoId)}`;
}

export async function uploadPlaceVideo(placeId: string, file: File): Promise<PlaceVideo> {
  const body = new FormData();
  body.append("file", file);
  const response = await request<{ data: PlaceVideo }>(`/api/places/${encodeURIComponent(placeId)}/videos`, {
    method: "POST",
    body,
  });
  return response.data;
}

export async function deletePlaceVideo(placeId: string, videoId: string): Promise<void> {
  await request<void>(
    `/api/places/${encodeURIComponent(placeId)}/videos/${encodeURIComponent(videoId)}`,
    { method: "DELETE" },
  );
}

export async function fetchProfile(): Promise<AuthUser> {
  const response = await request<{ data: AuthUser }>("/api/profile");
  return response.data;
}

export async function updateProfile(input: { name: string }): Promise<AuthUser> {
  const response = await request<{ data: AuthUser }>("/api/profile", { method: "PATCH", body: input });
  return response.data;
}

export async function changeProfilePassword(input: {
  currentPassword?: string;
  newPassword: string;
}): Promise<AuthUser> {
  const response = await request<{ data: AuthUser }>("/api/profile/password", { method: "POST", body: input });
  return response.data;
}

export function avatarUrl(image: string | null | undefined): string | null {
  if (!image) return null;
  if (image.startsWith("/api/")) return `${API_BASE}${image}`;
  return image;
}

export async function uploadAvatar(file: File): Promise<AuthUser> {
  const body = new FormData();
  body.append("file", file);
  const response = await request<{ data: AuthUser }>("/api/profile/avatar", { method: "POST", body });
  return response.data;
}

export async function removeAvatar(): Promise<AuthUser> {
  const response = await request<{ data: AuthUser }>("/api/profile/avatar", { method: "DELETE" });
  return response.data;
}
