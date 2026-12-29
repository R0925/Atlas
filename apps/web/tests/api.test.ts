import type { Place, PlaceInput } from "@atlas/shared";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  ApiClientError,
  createPlace,
  deletePlace,
  fetchPlaces,
  fetchStats,
  geocodePlaces,
  updatePlace,
} from "../lib/api";

const place: Place = {
  id: "plc_test",
  name: "Mount Fuji",
  country: "Japan",
  category: "mountain",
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
  category: "mountain",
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

  it("rethrows abort errors untouched", async () => {
    const abort = new DOMException("Aborted", "AbortError");
    mockFetch(async () => {
      throw abort;
    });

    await expect(geocodePlaces("Kyoto")).rejects.toBe(abort);
  });
});
