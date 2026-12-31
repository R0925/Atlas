"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Palette } from "lucide-react";
import { cx } from "@/lib/format";
import { useI18n } from "@/lib/i18n/client";
import { useTheme } from "@/lib/theme/client";
import { THEME_LIST } from "@/lib/themes";

/** Theme picker: a top-bar popover on auth screens, or an inline list inside the profile menu. */
export function ThemeSwitcher({
  className,
  variant = "popover",
}: {
  className?: string;
  variant?: "popover" | "inline";
}) {
  const { t } = useI18n();
  const { theme, setTheme } = useTheme();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (variant !== "popover" || !open) return;
    const frame = window.requestAnimationFrame(() => menuRef.current?.focus());
    function handlePointer(event: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) setOpen(false);
    }
    function handleKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    }
    document.addEventListener("mousedown", handlePointer);
    document.addEventListener("keydown", handleKey);
    return () => {
      window.cancelAnimationFrame(frame);
      document.removeEventListener("mousedown", handlePointer);
      document.removeEventListener("keydown", handleKey);
    };
  }, [open, variant]);

  const label = t("theme.button");
  const options = (
    <div className="space-y-1">
      {THEME_LIST.map((meta) => {
        const selected = meta.id === theme;
        return (
          <button
            key={meta.id}
            type="button"
            role="menuitemradio"
            aria-checked={selected}
            onClick={() => {
              setTheme(meta.id);
              if (variant === "popover") setOpen(false);
            }}
            className={cx(
              "flex min-h-[52px] w-full items-center gap-3 rounded-xl px-3 py-2 text-start transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40",
              selected ? "bg-sage" : "hover:bg-paper",
            )}
          >
            <span
              className="grid h-9 w-9 shrink-0 grid-cols-2 overflow-hidden rounded-[11px] border border-line shadow-sm"
              aria-hidden="true"
            >
              {meta.swatches.map((swatch) => (
                <span key={swatch} style={{ backgroundColor: swatch }} />
              ))}
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-1.5 text-[13px] font-extrabold text-ink">
                {t(meta.labelKey)}
                {selected ? <Check className="h-3.5 w-3.5 text-forest" strokeWidth={2.6} /> : null}
              </span>
              <span className="mt-0.5 block text-[10.5px] leading-snug text-muted">{t(meta.descriptionKey)}</span>
            </span>
          </button>
        );
      })}
    </div>
  );

  if (variant === "inline") {
    return (
      <div className={cx("px-0.5", className)}>
        <p className="flex items-center gap-1.5 px-3 pb-1 pt-1.5 text-[10px] font-extrabold uppercase tracking-[0.16em] text-muted">
          <Palette className="h-3 w-3" strokeWidth={2.4} aria-hidden="true" />
          {t("theme.menu")}
        </p>
        {options}
      </div>
    );
  }

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        ref={triggerRef}
        onClick={() => setOpen((value) => !value)}
        aria-label={label}
        title={label}
        aria-haspopup="menu"
        aria-expanded={open}
        className={cx(
          "inline-flex h-10 items-center justify-center gap-1.5 rounded-full border border-white/60 bg-cream/90 px-3 text-[12px] font-bold text-ink shadow-[0_10px_28px_-16px_rgba(28,42,36,0.45)] backdrop-blur-md transition-colors hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40",
          className,
        )}
      >
        <Palette className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
        <span className="sr-only sm:not-sr-only">{t("theme.menu")}</span>
      </button>

      {open ? (
        <>
          <div
            aria-hidden="true"
            onClick={() => {
              setOpen(false);
              triggerRef.current?.focus();
            }}
            className="atlas-backdrop fixed inset-0 z-[1100] bg-ink/15 backdrop-blur-[2px]"
          />
          <div
            ref={menuRef}
            role="menu"
            aria-label={t("theme.menu")}
            tabIndex={-1}
            className="atlas-menu absolute end-0 top-[calc(100%+8px)] z-[1200] w-[280px] origin-top rounded-2xl border border-line bg-cream p-2.5 shadow-[0_20px_50px_-24px_rgba(28,42,36,0.55)] focus:outline-none"
          >
            <p className="px-2 pb-1.5 pt-1 text-[10px] font-extrabold uppercase tracking-[0.16em] text-muted">
              {t("theme.menu")}
            </p>
            {options}
          </div>
        </>
      ) : null}
    </div>
  );
}
