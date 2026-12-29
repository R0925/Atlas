import { notFound } from "next/navigation";
import { AuthGate } from "@/components/AuthGate";
import { isLocale } from "@/lib/i18n/config";

export const dynamic = "force-dynamic";

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return <AuthGate />;
}
