import { describe, expect, it } from "vitest";
import { androidAssetLinks, DEFAULT_ANDROID_PACKAGE_NAME } from "../lib/assetlinks";

describe("androidAssetLinks", () => {
  const fingerprint = "AA:BB:CC:DD:EE:FF:00:11:22:33:44:55:66:77:88:99:AA:BB:CC:DD:EE:FF:00:11:22:33:44:55:66:77:88:99";

  it("returns an empty document until a signing fingerprint is configured", () => {
    expect(androidAssetLinks(undefined, undefined)).toEqual([]);
    expect(androidAssetLinks("com.example.atlas", "not-a-fingerprint")).toEqual([]);
  });

  it("builds the handle-all-URLs statement with normalized, deduplicated fingerprints", () => {
    const result = androidAssetLinks(
      " com.example.atlas ",
      `${fingerprint.toLowerCase()}, ${fingerprint}`,
    );
    expect(result).toEqual([
      {
        relation: ["delegate_permission/common.handle_all_urls"],
        target: {
          namespace: "android_app",
          package_name: "com.example.atlas",
          sha256_cert_fingerprints: [fingerprint],
        },
      },
    ]);
  });

  it("falls back to the default package name", () => {
    expect(androidAssetLinks(undefined, fingerprint)[0]?.target.package_name).toBe(DEFAULT_ANDROID_PACKAGE_NAME);
  });
});
