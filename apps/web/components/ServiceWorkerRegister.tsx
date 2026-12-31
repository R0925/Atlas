"use client";

import { useEffect } from "react";

const ATLAS_CACHE_PREFIX = "atlas-shell-";

/** Removes a production service worker and its caches when running under `next dev`. */
async function clearDevelopmentWorker() {
  try {
    const registrations = await navigator.serviceWorker.getRegistrations();
    await Promise.all(registrations.map((registration) => registration.unregister()));
    if ("caches" in window) {
      const keys = await caches.keys();
      await Promise.all(
        keys.filter((key) => key.startsWith(ATLAS_CACHE_PREFIX)).map((key) => caches.delete(key)),
      );
    }
  } catch {
    // Cleanup is best effort; the app still works without service worker support.
  }
}

/** Registers the offline-shell service worker in production and cleans it up in development. */
export function ServiceWorkerRegister() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;

    if (process.env.NODE_ENV !== "production") {
      void clearDevelopmentWorker();
      return;
    }

    function register() {
      navigator.serviceWorker
        .register("/sw.js", { updateViaCache: "none" })
        .then((registration) => registration.update())
        .catch(() => {
          // Registration failures should never block the app.
        });
    }

    if (document.readyState === "complete") {
      register();
      return;
    }
    window.addEventListener("load", register, { once: true });
    return () => window.removeEventListener("load", register);
  }, []);

  return null;
}
