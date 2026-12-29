import { notFound } from "next/navigation";

export const dynamic = "force-dynamic";

/** Any unknown path under a locale renders the localized not-found page inside the app shell. */
export default function CatchAllPage() {
  notFound();
}
