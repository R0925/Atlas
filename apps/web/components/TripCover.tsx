"use client";

import { useState } from "react";
import Image from "next/image";
import type { Trip } from "@atlas/shared";
import { placeImageUrl } from "@/lib/api";
import { cx } from "@/lib/format";

interface TripCoverProps {
  trip: Pick<Trip, "name" | "cover">;
  sizes: string;
  className?: string;
}

/** Chapter cover with a warm gradient fallback when no photo is set or the photo is gone. */
export function TripCover({ trip, sizes, className }: TripCoverProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const src = trip.cover ? placeImageUrl(trip.cover.placeId, trip.cover.imageId) : null;
  const showPhoto = Boolean(src) && failedSrc !== src;

  return (
    <span
      className={cx(
        "block overflow-hidden bg-[linear-gradient(135deg,#21483B_0%,#183A2F_52%,#2C5A48_100%)]",
        className,
      )}
    >
      {showPhoto && src ? (
        <Image
          src={src}
          alt=""
          fill
          unoptimized
          sizes={sizes}
          className="object-cover"
          onError={() => setFailedSrc(src)}
        />
      ) : (
        <span aria-hidden="true" className="pointer-events-none absolute inset-0">
          <span className="absolute -end-3 -top-4 h-14 w-14 rounded-full border border-white/10" />
          <span className="absolute -bottom-5 -start-2 h-16 w-16 rounded-full bg-[#D9B36B]/10 blur-lg" />
          <span className="absolute inset-0 opacity-30 [background-image:linear-gradient(rgba(255,255,255,0.07)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.07)_1px,transparent_1px)] [background-size:18px_18px]" />
        </span>
      )}
    </span>
  );
}
