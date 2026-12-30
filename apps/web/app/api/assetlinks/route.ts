import { androidAssetLinks } from "@/lib/assetlinks";

export const dynamic = "force-dynamic";

/** Served at `/.well-known/assetlinks.json` through the Next.js rewrite. */
export function GET() {
  return Response.json(
    androidAssetLinks(process.env.ANDROID_PACKAGE_NAME, process.env.ANDROID_SHA256_CERT_FINGERPRINTS),
    { headers: { "Cache-Control": "public, max-age=300" } },
  );
}
