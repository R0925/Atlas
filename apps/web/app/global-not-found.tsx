import type { Metadata } from "next";
import Link from "next/link";
import { Compass } from "lucide-react";
import "@fontsource-variable/fraunces/full.css";
import "@fontsource-variable/manrope";
import "@fontsource-variable/vazirmatn";
import "./globals.css";

export const metadata: Metadata = {
  title: "Off the map · Atlas",
  description: "This path doesn't lead anywhere. Head back to Atlas.",
};

/**
 * Fallback 404 for requests that never reach the localized `app/[locale]` layout.
 * Normal unknown paths are redirected by `proxy.ts` to `/{locale}/...` and use the localized not-found page.
 */
export default function GlobalNotFound() {
  return (
    <html lang="en" dir="ltr">
      <body>
        <main className="flex min-h-dvh items-center justify-center bg-paper px-6">
          <div className="max-w-md text-center">
            <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-[18px] bg-forest text-cream">
              <Compass className="h-7 w-7" strokeWidth={1.8} />
            </span>
            <p className="mt-6 text-[10px] font-extrabold uppercase tracking-[0.18em] text-coral">
              Off the map <span aria-hidden="true">·</span>{" "}
              <span lang="fa" dir="rtl">
                بیرون از نقشه
              </span>
            </p>
            <h1 className="mt-2 font-display text-[36px] font-semibold leading-[1.05] tracking-[-0.025em] text-ink">
              This path doesn&apos;t lead anywhere.
            </h1>
            <p lang="fa" dir="rtl" className="mt-2.5 font-display text-[22px] font-semibold leading-snug text-ink/80">
              این مسیر به جایی نمی‌رسد.
            </p>
            <p className="mt-3 text-[13.5px] leading-relaxed text-muted">
              The page you were looking for may have moved. Your places are waiting back on the map.
            </p>
            <p lang="fa" dir="rtl" className="mt-1.5 text-[13px] leading-relaxed text-muted">
              ممکن است صفحه‌ای که دنبالش بودید جابه‌جا شده باشد. مکان‌های شما در نقشه منتظرتان هستند.
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
              <Link
                href="/en"
                lang="en"
                className="inline-flex items-center justify-center rounded-full bg-ink px-5 py-2.5 text-[12.5px] font-bold text-cream transition-colors hover:bg-forest-dark"
              >
                Back to Atlas
              </Link>
              <Link
                href="/fa"
                lang="fa"
                className="inline-flex items-center justify-center rounded-full border border-line-strong bg-white px-5 py-2.5 text-[12.5px] font-bold text-ink transition-colors hover:border-forest/40"
              >
                بازگشت به اطلس
              </Link>
            </div>
          </div>
        </main>
      </body>
    </html>
  );
}
