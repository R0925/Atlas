import { describe, expect, it, vi } from "vitest";
import { geocodePlaces } from "../src/geocode.js";

function nominatimResponse(name: string, country: string): Response {
  return new Response(
    JSON.stringify([
      {
        name,
        display_name: `${name}, ${country}`,
        lat: "35.0116",
        lon: "135.7681",
        address: { country },
      },
    ]),
    { status: 200, headers: { "Content-Type": "application/json" } },
  );
}

describe("geocodePlaces", () => {
  it("sends accept-language and caches results per language", async () => {
    const fetchImpl = vi.fn(async (input: RequestInfo | URL) =>
      String(input).includes("accept-language=fa")
        ? nominatimResponse("کیوتو", "ژاپن")
        : nominatimResponse("Kyoto", "Japan"),
    );
    const options = { fetchImpl: fetchImpl as unknown as typeof fetch };

    const persian = await geocodePlaces("Language Test City", { ...options, language: "fa" });
    const english = await geocodePlaces("Language Test City", { ...options, language: "en" });
    const persianAgain = await geocodePlaces("Language Test City", { ...options, language: "fa" });

    expect(fetchImpl).toHaveBeenCalledTimes(2);
    const firstUrl = new URL(String(fetchImpl.mock.calls[0]?.[0]));
    const secondUrl = new URL(String(fetchImpl.mock.calls[1]?.[0]));
    expect(firstUrl.searchParams.get("q")).toBe("Language Test City");
    expect(firstUrl.searchParams.get("accept-language")).toBe("fa");
    expect(secondUrl.searchParams.get("accept-language")).toBe("en");

    expect(persian[0]).toEqual({
      name: "کیوتو",
      displayName: "کیوتو, ژاپن",
      country: "ژاپن",
      lat: 35.0116,
      lng: 135.7681,
    });
    expect(english[0]?.name).toBe("Kyoto");
    expect(persianAgain).toEqual(persian);
  });
});
