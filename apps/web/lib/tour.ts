export const TOUR_STORAGE_PREFIX = "atlas.tour.v1";

/** Each account gets its own first-run flag on this browser. */
export function tourStorageKey(userId: string): string {
  return `${TOUR_STORAGE_PREFIX}.${userId}`;
}

export function shouldShowTour(storedValue: string | null, replayNonce: number): boolean {
  return replayNonce > 0 || storedValue !== "1";
}
