"use client";

import Link from "next/link";
import { Compass } from "lucide-react";
import { useI18n } from "@/lib/i18n/client";

export default function NotFound() {
  const { locale, t } = useI18n();

  return (
    <main className="flex min-h-dvh items-center justify-center bg-paper px-6">
      <div className="max-w-sm text-center">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-[18px] bg-forest text-cream">
          <Compass className="h-7 w-7" strokeWidth={1.8} />
        </span>
        <p className="mt-6 text-[10px] font-extrabold uppercase tracking-[0.18em] text-coral">{t("notFound.eyebrow")}</p>
        <h1 className="mt-2 font-display text-[36px] font-semibold leading-[1.05] tracking-[-0.025em] text-ink">
          {t("notFound.title")}
        </h1>
        <p className="mt-3 text-[13.5px] leading-relaxed text-muted">{t("notFound.body")}</p>
        <Link
          href={`/${locale}`}
          className="mt-6 inline-flex items-center justify-center rounded-full bg-ink px-5 py-2.5 text-[12.5px] font-bold text-cream transition-colors hover:bg-forest-dark"
        >
          {t("notFound.cta")}
        </Link>
      </div>
    </main>
  );
}
