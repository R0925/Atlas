import type { Place } from "@atlas/shared";
import { notFound } from "next/navigation";
import { AtlasApp } from "@/components/AtlasApp";
import { isLocale } from "@/lib/i18n/config";

export const dynamic = "force-dynamic";

async function getInitialPlaces(): Promise<Place[] | null> {
  const apiUrl = (process.env.API_URL ?? "http://localhost:4000").replace(/\/$/, "");

  try {
    const response = await fetch(`${apiUrl}/api/places`, {
      cache: "no-store",
      signal: AbortSignal.timeout(4000),
    });
    if (!response.ok) return null;

    const payload = (await response.json()) as { data?: unknown };
    return Array.isArray(payload.data) ? (payload.data as Place[]) : null;
  } catch {
    // The client will retry and show a friendly offline state if the API is still waking up.
    return null;
  }
}

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  const initialPlaces = await getInitialPlaces();
  return <AtlasApp initialPlaces={initialPlaces} />;
}
