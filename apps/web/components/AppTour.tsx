"use client";

import { useEffect, useRef } from "react";
import { driver, type DriveStep, type Driver } from "driver.js";
import "driver.js/dist/driver.css";
import { useI18n } from "@/lib/i18n/client";
import { shouldShowTour, tourStorageKey } from "@/lib/tour";

const TOUR_DELAY_MS = 260;

function visibleElement(selector: string): Element | undefined {
  const elements = Array.from(document.querySelectorAll<HTMLElement>(selector));
  return elements.find((element) => element.getClientRects().length > 0);
}

function pushStep(steps: DriveStep[], selector: string, title: string, description: string) {
  const element = visibleElement(selector);
  if (element) steps.push({ element, popover: { title, description } });
}

/**
 * First-run guide for the journal. Shows once per account/browser, and can be replayed from the
 * account menu. Steps target visible controls so the same tour works on desktop and mobile.
 */
export function AppTour({
  userId,
  ready,
  replayNonce,
}: {
  userId: string;
  ready: boolean;
  replayNonce: number;
}) {
  const { t, dir } = useI18n();
  const driverRef = useRef<Driver | null>(null);
  const handledReplayRef = useRef(0);

  useEffect(() => {
    if (!ready) return;
    const storageKey = tourStorageKey(userId);
    let stored: string | null = null;
    try {
      stored = window.localStorage.getItem(storageKey);
    } catch {
      stored = null;
    }

    const requestedReplay = replayNonce > handledReplayRef.current;
    if (!requestedReplay && !(replayNonce === 0 && shouldShowTour(stored, 0))) return;
    handledReplayRef.current = replayNonce;

    const timer = window.setTimeout(() => {
      const steps: DriveStep[] = [
        {
          popover: {
            title: t("tour.welcome.title"),
            description: t("tour.welcome.body"),
          },
        },
      ];
      pushStep(steps, '[data-tour="add"]', t("tour.add.title"), t("tour.add.body"));
      pushStep(steps, '[data-tour="pin"]', t("tour.pin.title"), t("tour.pin.body"));
      pushStep(steps, '[data-tour="tabs"]', t("tour.tabs.title"), t("tour.tabs.body"));
      pushStep(steps, '[data-tour="status"]', t("tour.status.title"), t("tour.status.body"));
      pushStep(steps, '[data-tour="categories"]', t("tour.categories.title"), t("tour.categories.body"));
      pushStep(steps, '[data-tour="account"]', t("tour.account.title"), t("tour.account.body"));

      if (steps.length <= 1) return;

      const compact = window.matchMedia("(max-width: 639px)").matches;
      const driverObj = driver({
        steps,
        animate: true,
        smoothScroll: true,
        allowClose: true,
        overlayColor: "#10231d",
        overlayOpacity: 0.7,
        stagePadding: compact ? 9 : 6,
        stageRadius: compact ? 18 : 16,
        popoverOffset: compact ? 14 : 12,
        showProgress: true,
        progressText: t("tour.progress"),
        nextBtnText: t("tour.next"),
        prevBtnText: t("tour.back"),
        doneBtnText: t("tour.done"),
        closeBtnLabel: t("tour.stop"),
        showButtons: ["next", "previous", "close"],
        overlayClickBehavior: "none",
        skipMissingElement: true,
        popoverClass: `atlas-tour${dir === "rtl" ? " atlas-tour-rtl" : ""}`,
        onPopoverRender: (popover) => {
          popover.closeButton.textContent = t("tour.stop");
          popover.closeButton.setAttribute("aria-label", t("tour.stop"));
          popover.closeButton.setAttribute("title", t("tour.stop"));
          popover.footer.appendChild(popover.closeButton);
        },
        onDestroyed: () => {
          try {
            window.localStorage.setItem(storageKey, "1");
          } catch {
            // Private browsing or blocked storage: the tour will simply offer itself again.
          }
          driverRef.current = null;
        },
      });

      driverRef.current = driverObj;
      driverObj.drive();
    }, TOUR_DELAY_MS);

    return () => {
      window.clearTimeout(timer);
      driverRef.current?.destroy();
      driverRef.current = null;
    };
  }, [dir, ready, replayNonce, t, userId]);

  return null;
}
