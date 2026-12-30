"use client";

import {
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { pickSheetSnap, sheetHeightFor, sheetHeights, type SheetSnap } from "@/lib/sheet";

/** Movement (px) before pressing the handle counts as a drag rather than a tap. */
const TAP_SLOP = 6;
/** px per ms; a faster flick jumps to the next snap in that direction. */
const FLICK_VELOCITY = 0.45;
const SAMPLE_WINDOW_MS = 120;
const RELEASE_PAUSE_MS = 80;
const DESKTOP_QUERY = "(min-width: 1024px)";
const SHEET_VAR = "--atlas-sheet-height";
/** Extra height the fixed-size sheet hangs below the viewport; used to keep the list scrollable at any snap. */
const SHEET_EXTRA_VAR = "--atlas-sheet-extra";

interface DragSample {
  y: number;
  t: number;
}

interface DragState {
  pointerId: number;
  startY: number;
  startHeight: number;
  moved: boolean;
  samples: DragSample[];
}

export interface SheetHandleProps {
  onPointerDown: (event: ReactPointerEvent<HTMLButtonElement>) => void;
  onPointerMove: (event: ReactPointerEvent<HTMLButtonElement>) => void;
  onPointerUp: (event: ReactPointerEvent<HTMLButtonElement>) => void;
  onPointerCancel: (event: ReactPointerEvent<HTMLButtonElement>) => void;
  onClick: (event: ReactMouseEvent<HTMLButtonElement>) => void;
}

function isDesktopViewport(): boolean {
  return typeof window !== "undefined" && window.matchMedia(DESKTOP_QUERY).matches;
}

function releaseVelocity(samples: DragSample[], now: number): number {
  const last = samples[samples.length - 1];
  if (!last || now - last.t > RELEASE_PAUSE_MS) return 0;

  let first: DragSample | null = null;
  for (let index = samples.length - 2; index >= 0; index -= 1) {
    const sample = samples[index];
    if (!sample) continue;
    if (last.t - sample.t > SAMPLE_WINDOW_MS) break;
    first = sample;
  }
  if (!first) first = samples[samples.length - 2] ?? null;
  if (!first) return 0;

  const elapsed = last.t - first.t;
  return elapsed > 0 ? (first.y - last.y) / elapsed : 0;
}

/**
 * Mobile places drawer. The sheet height lives in the `--atlas-sheet-height` custom property on the
 * app root, so the sidebar, the floating map tools and Leaflet's fit padding all follow the same value.
 */
export function useSheetDrawer() {
  const rootRef = useRef<HTMLDivElement>(null);
  const [snap, setSnap] = useState<SheetSnap>("mid");
  const snapRef = useRef<SheetSnap>("mid");
  const dragRef = useRef<DragState | null>(null);
  const pendingHeightRef = useRef<number | null>(null);
  const frameRef = useRef<number | null>(null);

  const writeHeight = useCallback((height: number | null) => {
    const root = rootRef.current;
    if (!root) return;
    if (height === null) root.style.removeProperty(SHEET_VAR);
    else root.style.setProperty(SHEET_VAR, `${Math.round(height)}px`);
  }, []);

  const writeExtra = useCallback((height: number) => {
    const root = rootRef.current;
    if (!root) return;
    const expanded = sheetHeights(window.innerHeight).expanded;
    root.style.setProperty(SHEET_EXTRA_VAR, `${Math.max(0, expanded - height)}px`);
  }, []);

  const cancelPendingHeight = useCallback(() => {
    if (frameRef.current !== null) {
      window.cancelAnimationFrame(frameRef.current);
      frameRef.current = null;
    }
    pendingHeightRef.current = null;
  }, []);

  const animateTo = useCallback(
    (next: SheetSnap) => {
      snapRef.current = next;
      setSnap(next);
      const root = rootRef.current;
      if (!root) return;
      cancelPendingHeight();
      root.removeAttribute("data-sheet-dragging");
      if (!isDesktopViewport()) {
        const height = sheetHeightFor(next, window.innerHeight);
        writeHeight(height);
        writeExtra(height);
      }
    },
    [cancelPendingHeight, writeExtra, writeHeight],
  );

  const toggle = useCallback(() => {
    const current = snapRef.current;
    animateTo(current === "peek" ? "mid" : current === "mid" ? "expanded" : "mid");
  }, [animateTo]);

  /* Selecting a place from an expanded list should uncover the map it is flying to. */
  const revealMap = useCallback(() => {
    if (snapRef.current === "expanded") animateTo("mid");
  }, [animateTo]);

  /* Mobile-only: collapse the drawer to its peek height to uncover the map (e.g. pin-drop mode). */
  const minimize = useCallback(() => {
    if (isDesktopViewport()) return;
    if (snapRef.current !== "peek") animateTo("peek");
  }, [animateTo]);

  /* Keep the snap height in sync with the viewport; desktop ignores the variable entirely. */
  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const query = window.matchMedia(DESKTOP_QUERY);

    const sync = () => {
      if (query.matches) {
        dragRef.current = null;
        cancelPendingHeight();
        root.removeAttribute("data-sheet-dragging");
        root.style.removeProperty(SHEET_VAR);
        root.style.removeProperty(SHEET_EXTRA_VAR);
      } else if (!dragRef.current) {
        const height = sheetHeightFor(snapRef.current, window.innerHeight);
        root.style.setProperty(SHEET_VAR, `${height}px`);
        writeExtra(height);
      }
    };

    sync();
    window.addEventListener("resize", sync);
    query.addEventListener("change", sync);
    return () => {
      window.removeEventListener("resize", sync);
      query.removeEventListener("change", sync);
      cancelPendingHeight();
    };
  }, [cancelPendingHeight, writeExtra]);

  const handlePointerDown = useCallback(
    (event: ReactPointerEvent<HTMLButtonElement>) => {
      if (event.pointerType === "mouse" && event.button !== 0) return;
      if (!event.isPrimary || dragRef.current || isDesktopViewport()) return;
      const root = rootRef.current;
      if (!root) return;

      const current = Number.parseFloat(root.style.getPropertyValue(SHEET_VAR));
      const startHeight =
        Number.isFinite(current) && current > 0 ? current : sheetHeightFor(snapRef.current, window.innerHeight);

      dragRef.current = {
        pointerId: event.pointerId,
        startY: event.clientY,
        startHeight,
        moved: false,
        samples: [{ y: event.clientY, t: event.timeStamp }],
      };
      event.currentTarget.setPointerCapture(event.pointerId);
      root.setAttribute("data-sheet-dragging", "true");
      writeHeight(startHeight);
      event.preventDefault();
    },
    [writeHeight],
  );

  const handlePointerMove = useCallback(
    (event: ReactPointerEvent<HTMLButtonElement>) => {
      const drag = dragRef.current;
      if (!drag || drag.pointerId !== event.pointerId) return;

      const delta = drag.startY - event.clientY;
      if (!drag.moved) {
        if (Math.abs(delta) < TAP_SLOP) return;
        drag.moved = true;
      }

      const heights = sheetHeights(window.innerHeight);
      const next = Math.min(heights.expanded, Math.max(heights.peek, drag.startHeight + delta));
      drag.samples.push({ y: event.clientY, t: event.timeStamp });
      if (drag.samples.length > 8) drag.samples.shift();

      /* Coalesce pointer events to one composited transform update per animation frame. */
      pendingHeightRef.current = next;
      if (frameRef.current === null) {
        frameRef.current = window.requestAnimationFrame(() => {
          frameRef.current = null;
          if (pendingHeightRef.current !== null) writeHeight(pendingHeightRef.current);
        });
      }
    },
    [writeHeight],
  );

  const finishPointer = useCallback(
    (event: ReactPointerEvent<HTMLButtonElement>, cancelled: boolean) => {
      const drag = dragRef.current;
      if (!drag || drag.pointerId !== event.pointerId) return;
      dragRef.current = null;
      if (frameRef.current !== null) {
        window.cancelAnimationFrame(frameRef.current);
        frameRef.current = null;
      }
      if (pendingHeightRef.current !== null) {
        writeHeight(pendingHeightRef.current);
        pendingHeightRef.current = null;
      }
      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }

      if (cancelled) {
        animateTo(snapRef.current);
        return;
      }

      if (!drag.moved) {
        toggle();
        return;
      }

      const root = rootRef.current;
      const raw = root ? Number.parseFloat(root.style.getPropertyValue(SHEET_VAR)) : Number.NaN;
      const currentHeight = Number.isFinite(raw) ? raw : drag.startHeight;
      const velocity = releaseVelocity(drag.samples, event.timeStamp);
      animateTo(pickSheetSnap(sheetHeights(window.innerHeight), currentHeight, velocity, FLICK_VELOCITY));
    },
    [animateTo, toggle, writeHeight],
  );

  const handlePointerUp = useCallback(
    (event: ReactPointerEvent<HTMLButtonElement>) => finishPointer(event, false),
    [finishPointer],
  );
  const handlePointerCancel = useCallback(
    (event: ReactPointerEvent<HTMLButtonElement>) => finishPointer(event, true),
    [finishPointer],
  );

  const handleClick = useCallback(
    (event: ReactMouseEvent<HTMLButtonElement>) => {
      /* Pointer taps are handled on pointerup so a drag never triggers a click. */
      if (event.detail !== 0) return;
      toggle();
    },
    [toggle],
  );

  return {
    rootRef,
    snap,
    revealMap,
    minimize,
    handleProps: {
      onPointerDown: handlePointerDown,
      onPointerMove: handlePointerMove,
      onPointerUp: handlePointerUp,
      onPointerCancel: handlePointerCancel,
      onClick: handleClick,
    } satisfies SheetHandleProps,
  };
}
