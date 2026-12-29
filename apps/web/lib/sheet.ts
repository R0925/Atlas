export type SheetSnap = "peek" | "mid" | "expanded";

/** Height of the minimized drawer: grip + stats + search + status filter. */
const PEEK_HEIGHT = 216;
/** How much of the map stays visible above the fully expanded drawer (the floating top bar). */
const EXPANDED_GAP = 64;
const MID_RATIO = 0.58;

export interface SheetHeights {
  peek: number;
  mid: number;
  expanded: number;
}

export function sheetHeights(viewportHeight: number): SheetHeights {
  const height = Math.max(1, viewportHeight);
  const expanded = Math.max(0, height - EXPANDED_GAP);
  const peek = Math.min(PEEK_HEIGHT, Math.round(height * 0.5), expanded);
  const mid = Math.min(expanded, Math.max(peek, Math.round(height * MID_RATIO)));
  return { peek, mid, expanded };
}

export function sheetHeightFor(snap: SheetSnap, viewportHeight: number): number {
  return sheetHeights(viewportHeight)[snap];
}

/** Pick the snap point a release should settle on, taking a flick's direction into account. */
export function pickSheetSnap(
  heights: SheetHeights,
  currentHeight: number,
  velocity: number,
  flickVelocity = 0.45,
): SheetSnap {
  const order: SheetSnap[] = ["peek", "mid", "expanded"];

  if (velocity > flickVelocity) {
    return order.find((snap) => heights[snap] > currentHeight + 1) ?? "expanded";
  }
  if (velocity < -flickVelocity) {
    const below = [...order].reverse().find((snap) => heights[snap] < currentHeight - 1);
    return below ?? "peek";
  }

  let best: SheetSnap = "peek";
  let bestDistance = Number.POSITIVE_INFINITY;
  for (const snap of order) {
    const distance = Math.abs(heights[snap] - currentHeight);
    if (distance < bestDistance) {
      best = snap;
      bestDistance = distance;
    }
  }
  return best;
}
