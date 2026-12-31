import { existsSync } from "node:fs";
import { resolve } from "node:path";
import type { NextConfig } from "next";

/*
 * Optional repo-root .env supplies API_URL for the /backend rewrite.
 * Real environment variables win, and a missing file is simply skipped.
 * Note: Next.js bakes rewrites into the build, so set API_URL before `pnpm build`
 * for production; during `pnpm dev` the file is picked up on server start.
 */
const rootEnv = resolve(process.cwd(), "../../.env");
if (existsSync(rootEnv) && typeof process.loadEnvFile === "function") {
  process.loadEnvFile(rootEnv);
}

const apiUrl = process.env.API_URL ?? "http://localhost:4000";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  devIndicators: false,
  experimental: {
    // The root layout lives under app/[locale], so unmatched URLs need a standalone 404 document.
    globalNotFound: true,
  },
  async headers() {
    return [
      {
        source: "/sw.js",
        headers: [
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Service-Worker-Allowed", value: "/" },
        ],
      },
      {
        source: "/offline.html",
        headers: [{ key: "Cache-Control", value: "no-cache" }],
      },
    ];
  },
  async rewrites() {
    return [
      {
        source: "/.well-known/assetlinks.json",
        destination: "/api/assetlinks",
      },
      {
        source: "/backend/:path*",
        destination: `${apiUrl}/:path*`,
      },
    ];
  },
};

export default nextConfig;
