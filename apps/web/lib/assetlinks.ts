export const DEFAULT_ANDROID_PACKAGE_NAME = "com.atlas.journal";

export interface AssetLinkStatement {
  relation: string[];
  target: {
    namespace: "android_app";
    package_name: string;
    sha256_cert_fingerprints: string[];
  };
}

/** Builds the Digital Asset Links document that verifies a Trusted Web Activity. */
export function androidAssetLinks(
  packageName: string | undefined,
  fingerprints: string | undefined,
): AssetLinkStatement[] {
  const normalized = (fingerprints ?? "")
    .split(/[,\s]+/)
    .map((value) => value.trim().toUpperCase())
    .filter((value) => /^([0-9A-F]{2}:){31}[0-9A-F]{2}$/.test(value));

  if (normalized.length === 0) return [];

  return [
    {
      relation: ["delegate_permission/common.handle_all_urls"],
      target: {
        namespace: "android_app",
        package_name: packageName?.trim() || DEFAULT_ANDROID_PACKAGE_NAME,
        sha256_cert_fingerprints: Array.from(new Set(normalized)),
      },
    },
  ];
}
