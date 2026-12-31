import type { Place, PlaceInput, Trip, TripInput } from "@atlas/shared";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  ApiClientError,
  avatarUrl,
  changeProfilePassword,
  createPlace,
  createTrip,
  deletePlace,
  deleteTrip,
  fetchPlaces,
  fetchPlaceImages,
  fetchProfile,
  fetchStats,
  fetchTrips,
  geocodePlaces,
  placeImageUrl,
  uploadPlaceImage,
  deletePlaceImage,
  deletePlaceVideo,
  fetchPlaceVideos,
  placeVideoUrl,
  uploadPlaceVideo,
  updatePlace,
  updateProfile,
  updateTrip,
} from "../lib/api";

const place: Place = {
  id: "plc_test",
  name: "Mount Fuji",
  country: "Japan",
  category: "fun",
  status: "planned",
  notes: "Sunrise from the summit.",
  lat: 35.3606,
  lng: 138.7274,
  rating: 5,
  createdAt: "2026-06-01T12:00:00.000Z",
  updatedAt: "2026-06-01T12:00:00.000Z",
};

const input: PlaceInput = {
  name: "Mount Fuji",
  country: "Japan",
  category: "fun",
  status: "planned",
  notes: "Sunrise from the summit.",
  lat: 35.3606,
  lng: 138.7274,
  rating: 5,
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function mockFetch(implementation: (url: string, init?: RequestInit) => Promise<Response>) {
  const fetchMock = vi.fn((inputArg: RequestInfo | URL, init?: RequestInit) =>
    implementation(String(inputArg), init),
  );
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Atlas API client", () => {
  it("fetches the place list through the /backend proxy", async () => {
    const fetchMock = mockFetch(async () => jsonResponse({ data: [place] }));

    await expect(fetchPlaces()).resolves.toEqual([place]);
    expect(fetchMock).toHaveBeenCalledWith(
      "/backend/api/places",
      expect.objectContaining({ headers: expect.objectContaining({ Accept: "application/json" }) }),
    );
  });

  it("fetches aggregate stats", async () => {
    mockFetch(async () => jsonResponse({ data: { total: 1 } }));

    await expect(fetchStats()).resolves.toEqual({ total: 1 });
  });

  it("creates a place with a JSON body", async () => {
    const fetchMock = mockFetch(async () => jsonResponse({ data: place }, 201));

    await expect(createPlace(input)).resolves.toEqual(place);

    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe("/backend/api/places");
    expect(init?.method).toBe("POST");
    expect(init?.headers).toMatchObject({
      Accept: "application/json",
      "Content-Type": "application/json",
    });
    expect(JSON.parse(String(init?.body))).toEqual(input);
  });

  it("updates a place with PATCH", async () => {
    const fetchMock = mockFetch(async () => jsonResponse({ data: { ...place, rating: 4 } }));

    const updated = await updatePlace("plc_test", { rating: 4 });

    expect(updated.rating).toBe(4);
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe("/backend/api/places/plc_test");
    expect(init?.method).toBe("PATCH");
    expect(JSON.parse(String(init?.body))).toEqual({ rating: 4 });
  });

  it("deletes a place and accepts an empty 204 response", async () => {
    const fetchMock = mockFetch(async () => new Response(null, { status: 204 }));

    await expect(deletePlace("plc_test")).resolves.toBeUndefined();
    expect(fetchMock.mock.calls[0]?.[1]?.method).toBe("DELETE");
  });

  it("lists gallery images and builds authenticated same-origin image URLs", async () => {
    const image = {
      id: "photo-1",
      name: "sunset.jpg",
      contentType: "image/jpeg",
      size: 1024,
      uploadedAt: "2026-06-01T12:00:00.000Z",
    };
    const fetchMock = mockFetch(async () => jsonResponse({ data: [image] }));

    await expect(fetchPlaceImages("place/one")).resolves.toEqual([image]);
    expect(fetchMock.mock.calls[0]?.[0]).toBe("/backend/api/places/place%2Fone/images");
    expect(placeImageUrl("place/one", image.id)).toBe("/backend/api/places/place%2Fone/images/photo-1");
  });

  it("uploads a photo as multipart form data without setting the boundary header manually", async () => {
    const image = {
      id: "photo-1",
      name: "sunset.jpg",
      contentType: "image/jpeg",
      size: 4,
      uploadedAt: "2026-06-01T12:00:00.000Z",
    };
    const fetchMock = mockFetch(async () => jsonResponse({ data: image }, 201));
    const photo = new File([new Uint8Array([1, 2, 3, 4])], image.name, { type: image.contentType });

    await expect(uploadPlaceImage("place-1", photo)).resolves.toEqual(image);
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe("/backend/api/places/place-1/images");
    expect(init?.method).toBe("POST");
    expect(init?.credentials).toBe("include");
    expect(init?.headers).not.toHaveProperty("Content-Type");
    expect(init?.body).toBeInstanceOf(FormData);
  });

  it("deletes a gallery image", async () => {
    const fetchMock = mockFetch(async () => new Response(null, { status: 204 }));

    await expect(deletePlaceImage("place-1", "photo-1")).resolves.toBeUndefined();
    expect(fetchMock.mock.calls[0]?.[0]).toBe("/backend/api/places/place-1/images/photo-1");
    expect(fetchMock.mock.calls[0]?.[1]).toMatchObject({ method: "DELETE", credentials: "include" });
  });

  it("lists, uploads, addresses and deletes gallery videos", async () => {
    const video = {
      id: "video-1",
      name: "sunset.mp4",
      contentType: "video/mp4",
      size: 1024,
      uploadedAt: "2026-06-01T12:00:00.000Z",
    };
    const fetchMock = mockFetch(async (url) => {
      if (url.endsWith("/videos/video-1") && url.startsWith("/backend") && fetchMock.mock.calls.at(-1)?.[1]?.method === "DELETE") {
        return new Response(null, { status: 204 });
      }
      if (fetchMock.mock.calls.at(-1)?.[1]?.method === "POST") return jsonResponse({ data: video }, 201);
      return jsonResponse({ data: [video] });
    });

    await expect(fetchPlaceVideos("place/one")).resolves.toEqual([video]);
    expect(fetchMock.mock.calls[0]?.[0]).toBe("/backend/api/places/place%2Fone/videos");
    expect(placeVideoUrl("place/one", video.id)).toBe("/backend/api/places/place%2Fone/videos/video-1");

    const clip = new File([new Uint8Array([1, 2, 3, 4])], video.name, { type: video.contentType });
    await expect(uploadPlaceVideo("place-1", clip)).resolves.toEqual(video);
    const [uploadUrl, uploadInit] = fetchMock.mock.calls[1]!;
    expect(uploadUrl).toBe("/backend/api/places/place-1/videos");
    expect(uploadInit?.method).toBe("POST");
    expect(uploadInit?.headers).not.toHaveProperty("Content-Type");
    expect(uploadInit?.body).toBeInstanceOf(FormData);

    await expect(deletePlaceVideo("place-1", "video-1")).resolves.toBeUndefined();
    expect(fetchMock.mock.calls[2]?.[0]).toBe("/backend/api/places/place-1/videos/video-1");
    expect(fetchMock.mock.calls[2]?.[1]).toMatchObject({ method: "DELETE", credentials: "include" });
  });

  it("lists, creates, updates and deletes chapters", async () => {
    const trip: Trip = {
      id: "trip-1",
      name: "Spring in Japan",
      notes: "Cherry blossom route.",
      startDate: "2026-03-24",
      endDate: "2026-04-05",
      placeIds: ["plc_test"],
      cover: null,
      createdAt: "2026-06-01T12:00:00.000Z",
      updatedAt: "2026-06-01T12:00:00.000Z",
    };
    const input: TripInput = {
      name: "Spring in Japan",
      notes: "Cherry blossom route.",
      startDate: "2026-03-24",
      endDate: "2026-04-05",
      placeIds: ["plc_test"],
      cover: null,
    };
    const fetchMock = mockFetch(async (url) => {
      const method = fetchMock.mock.calls.at(-1)?.[1]?.method;
      if (method === "DELETE") return new Response(null, { status: 204 });
      if (url === "/backend/api/trips" && method === "POST") return jsonResponse({ data: trip }, 201);
      if (url === "/backend/api/trips/trip-1" && method === "PATCH") {
        return jsonResponse({ data: { ...trip, name: "Autumn in Japan" } });
      }
      return jsonResponse({ data: [trip] });
    });

    await expect(fetchTrips()).resolves.toEqual([trip]);
    await expect(createTrip(input)).resolves.toEqual(trip);
    await expect(updateTrip("trip-1", { name: "Autumn in Japan" })).resolves.toMatchObject({
      name: "Autumn in Japan",
    });
    await expect(deleteTrip("trip-1")).resolves.toBeUndefined();

    expect(fetchMock.mock.calls[0]?.[0]).toBe("/backend/api/trips");
    expect(fetchMock.mock.calls[1]?.[1]).toMatchObject({
      method: "POST",
      headers: expect.objectContaining({ "Content-Type": "application/json" }),
    });
    expect(JSON.parse(String(fetchMock.mock.calls[1]?.[1]?.body))).toEqual(input);
    expect(fetchMock.mock.calls[2]?.[0]).toBe("/backend/api/trips/trip-1");
    expect(fetchMock.mock.calls[2]?.[1]?.method).toBe("PATCH");
    expect(fetchMock.mock.calls[3]?.[0]).toBe("/backend/api/trips/trip-1");
    expect(fetchMock.mock.calls[3]?.[1]?.method).toBe("DELETE");
  });

  it("geocodes with an encoded query and forwards the abort signal", async () => {
    const fetchMock = mockFetch(async () =>
      jsonResponse({ data: [{ name: "Reykjavik", displayName: "Reykjavik, Iceland", country: "Iceland", lat: 64.14, lng: -21.94 }] }),
    );
    const controller = new AbortController();

    const results = await geocodePlaces("Reykjavik, Iceland", controller.signal);

    expect(results[0]?.name).toBe("Reykjavik");
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe("/backend/api/geocode?q=Reykjavik%2C%20Iceland");
    expect(init?.signal).toBe(controller.signal);
  });

  it("asks the geocoder for results in the active language", async () => {
    const fetchMock = mockFetch(async () => jsonResponse({ data: [] }));

    await geocodePlaces("Kyoto", undefined, "fa");

    expect(fetchMock.mock.calls[0]?.[0]).toBe("/backend/api/geocode?q=Kyoto&lang=fa");
  });

  it("maps API error payloads to ApiClientError", async () => {
    mockFetch(async () =>
      jsonResponse(
        {
          error: {
            code: "VALIDATION_ERROR",
            message: "Please check the highlighted fields.",
            details: { name: ["Name is required."] },
          },
        },
        422,
      ),
    );

    const error = await createPlace({ ...input, name: "" }).catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ApiClientError);
    expect(error).toMatchObject({
      name: "ApiClientError",
      status: 422,
      code: "VALIDATION_ERROR",
      message: "Please check the highlighted fields.",
      details: { name: ["Name is required."] },
    });
  });

  it("falls back to a generic message for non-JSON error responses", async () => {
    mockFetch(async () => new Response("upstream exploded", { status: 500 }));

    const error = await fetchPlaces().catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ApiClientError);
    expect(error).toMatchObject({
      status: 500,
      code: "UNKNOWN_ERROR",
      message: "Something went wrong. Please try again.",
    });
  });

  it("reports network failures as a friendly ApiClientError", async () => {
    mockFetch(async () => {
      throw new TypeError("fetch failed");
    });

    const error = await fetchPlaces().catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ApiClientError);
    expect(error).toMatchObject({ status: 0, code: "NETWORK_ERROR" });
  });

  it("loads and updates the signed-in profile", async () => {
    const profile = {
      id: "user-1",
      name: "Atlas User",
      email: "user@example.com",
      image: "/api/profile/avatar/avatar-1",
      hasPassword: true,
    };
    const fetchMock = mockFetch(async (url, init) => {
      if (init?.method === "PATCH") return jsonResponse({ data: { ...profile, name: "Renamed" } });
      return jsonResponse({ data: profile });
    });

    await expect(fetchProfile()).resolves.toEqual(profile);
    await expect(updateProfile({ name: "Renamed" })).resolves.toEqual({ ...profile, name: "Renamed" });
    expect(fetchMock).toHaveBeenCalledWith(
      "/backend/api/profile",
      expect.objectContaining({ credentials: "include" }),
    );
    expect(fetchMock).toHaveBeenCalledWith(
      "/backend/api/profile",
      expect.objectContaining({ method: "PATCH", body: JSON.stringify({ name: "Renamed" }) }),
    );
    expect(avatarUrl("/api/profile/avatar/avatar-1")).toBe("/backend/api/profile/avatar/avatar-1");
  });

  it("sends password changes to the profile endpoint", async () => {
    const fetchMock = mockFetch(async () => jsonResponse({ data: { id: "user-1", hasPassword: true } }));
    await expect(
      changeProfilePassword({ currentPassword: "old-password-123", newPassword: "new-password-456" }),
    ).resolves.toMatchObject({ hasPassword: true });
    expect(fetchMock).toHaveBeenCalledWith(
      "/backend/api/profile/password",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ currentPassword: "old-password-123", newPassword: "new-password-456" }),
      }),
    );
  });

  it("rethrows abort errors untouched", async () => {
    const abort = new DOMException("Aborted", "AbortError");
    mockFetch(async () => {
      throw abort;
    });

    await expect(geocodePlaces("Kyoto")).rejects.toBe(abort);
  });
});
