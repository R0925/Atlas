"use client";

import { BrandMark } from "@/components/BrandMark";
import { useI18n } from "@/lib/i18n/client";

export default function Loading() {
  const { t } = useI18n();

  return (
    <div className="flex h-dvh w-full items-center justify-center bg-paper">
      <div className="flex flex-col items-center gap-4">
        <BrandMark className="h-14 w-14 animate-pulse rounded-[18px]" />
        <div className="text-center">
          <p className="font-display text-[28px] font-semibold leading-none tracking-[-0.025em] text-ink">
            Atlas<span className="text-coral">.</span>
          </p>
          <p className="mt-2 text-[12px] font-semibold uppercase tracking-[0.16em] text-muted/70">
            {t("loading.tagline")}
          </p>
        </div>
      </div>
    </div>
  );
}
