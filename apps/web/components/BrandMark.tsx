import { cx } from "@/lib/format";

export function BrandMark({ className }: { className?: string }) {
  return (
    <span
      className={cx(
        "relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-[14px] bg-forest text-cream shadow-[0_8px_18px_-8px_rgba(28,42,36,0.7)]",
        className ?? "h-11 w-11",
      )}
      aria-hidden="true"
    >
      <svg viewBox="0 0 44 44" className="h-full w-full" fill="none">
        <circle cx="22" cy="22" r="15.5" stroke="currentColor" strokeOpacity="0.22" strokeWidth="1" />
        <path
          d="M22 7.5 25.4 18.6 36.5 22 25.4 25.4 22 36.5 18.6 25.4 7.5 22 18.6 18.6 22 7.5Z"
          fill="currentColor"
        />
        <path d="M22 7.5 22 36.5M7.5 22 36.5 22" stroke="#F6F1E7" strokeOpacity="0.0" />
        <circle cx="22" cy="22" r="3.2" fill="var(--color-coral)" stroke="var(--color-cream)" strokeWidth="1.3" />
        <circle cx="35" cy="10" r="1.6" fill="var(--color-ochre)" />
      </svg>
    </span>
  );
}
