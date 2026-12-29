import type {
  GeocodeResponse,
  GeocodeResult,
  Place,
  PlaceInput,
  PlaceListResponse,
  PlaceStats,
  PlaceUpdateInput,
} from "@atlas/shared";

const API_BASE = (process.env.NEXT_PUBLIC_API_BASE ?? "/backend").replace(/\/$/, "");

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

  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...rest,
      credentials: "include",
      headers: {
        Accept: "application/json",
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...headers,
      },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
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

export async function geocodePlaces(query: string, signal?: AbortSignal, locale?: string): Promise<GeocodeResult[]> {
  const lang = locale ? `&lang=${encodeURIComponent(locale)}` : "";
  const response = await request<GeocodeResponse>(`/api/geocode?q=${encodeURIComponent(query)}${lang}`, { signal });
  return response.data;
}
