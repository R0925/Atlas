import { describe, expect, it } from "vitest";
import { resolveOAuthConfig } from "../src/oauth";


describe("resolveOAuthConfig", () => {
  it("returns no providers when no OAuth2 credentials are configured", () => {
    expect(resolveOAuthConfig({})).toEqual({
      providers: [],
      socialProviders: {},
      genericProviders: [],
    });
  });

  it("ignores providers with only one half of the credentials", () => {
    const resolved = resolveOAuthConfig({ GOOGLE_CLIENT_ID: "google-id" });
    expect(resolved.providers).toEqual([]);
    expect(resolved.socialProviders).toEqual({});
  });

  it("enables Google and GitHub with complete credentials", () => {
    const resolved = resolveOAuthConfig({
      GOOGLE_CLIENT_ID: " google-id ",
      GOOGLE_CLIENT_SECRET: " google-secret ",
      GITHUB_CLIENT_ID: "github-id",
      GITHUB_CLIENT_SECRET: "github-secret",
    });

    expect(resolved.providers).toEqual([
      { id: "google", name: "Google", icon: "google" },
      { id: "github", name: "GitHub", icon: "github" },
    ]);
    expect(resolved.socialProviders).toEqual({
      google: { clientId: "google-id", clientSecret: "google-secret" },
      github: { clientId: "github-id", clientSecret: "github-secret" },
    });
    expect(resolved.genericProviders).toEqual([]);
  });

  it("builds a generic OAuth2/OIDC provider from manual endpoints", () => {
    const resolved = resolveOAuthConfig({
      OAUTH2_PROVIDER_ID: "acme",
      OAUTH2_PROVIDER_NAME: "Acme ID",
      OAUTH2_CLIENT_ID: "acme-id",
      OAUTH2_CLIENT_SECRET: "acme-secret",
      OAUTH2_AUTHORIZATION_URL: "https://id.acme.test/authorize",
      OAUTH2_TOKEN_URL: "https://id.acme.test/token",
      OAUTH2_USERINFO_URL: "https://id.acme.test/userinfo",
      OAUTH2_SCOPES: "openid, email",
      OAUTH2_PKCE: "false",
    });

    expect(resolved.providers).toEqual([{ id: "acme", name: "Acme ID", icon: "generic" }]);
    expect(resolved.genericProviders).toHaveLength(1);
    expect(resolved.genericProviders[0]).toMatchObject({
      providerId: "acme",
      name: "Acme ID",
      clientId: "acme-id",
      clientSecret: "acme-secret",
      authorizationUrl: "https://id.acme.test/authorize",
      tokenUrl: "https://id.acme.test/token",
      userInfoUrl: "https://id.acme.test/userinfo",
      scopes: ["openid", "email"],
      pkce: false,
    });
  });

  it("supports OIDC discovery and requires verified ID tokens", () => {
    const resolved = resolveOAuthConfig({
      OAUTH2_PROVIDER_ID: "oidc",
      OAUTH2_CLIENT_ID: "oidc-id",
      OAUTH2_CLIENT_SECRET: "oidc-secret",
      OAUTH2_DISCOVERY_URL: "https://id.example.test/.well-known/openid-configuration",
    });

    expect(resolved.genericProviders[0]).toMatchObject({
      providerId: "oidc",
      name: "oidc",
      discoveryUrl: "https://id.example.test/.well-known/openid-configuration",
      requireIdTokenVerification: true,
      scopes: ["openid", "profile", "email"],
      pkce: true,
    });
  });

  it("rejects incomplete or conflicting generic OAuth2 configuration", () => {
    expect(() =>
      resolveOAuthConfig({
        OAUTH2_CLIENT_ID: "id",
        OAUTH2_CLIENT_SECRET: "secret",
      }),
    ).toThrow(/OAUTH2_DISCOVERY_URL/);

    expect(() =>
      resolveOAuthConfig({
        GOOGLE_CLIENT_ID: "google-id",
        GOOGLE_CLIENT_SECRET: "google-secret",
        OAUTH2_PROVIDER_ID: "google",
        OAUTH2_CLIENT_ID: "id",
        OAUTH2_CLIENT_SECRET: "secret",
        OAUTH2_DISCOVERY_URL: "https://id.example.test/.well-known/openid-configuration",
      }),
    ).toThrow(/conflicts/);
  });

  it("maps generic OIDC profile fields onto Atlas user fields", async () => {
    const resolved = resolveOAuthConfig({
      OAUTH2_CLIENT_ID: "id",
      OAUTH2_CLIENT_SECRET: "secret",
      OAUTH2_DISCOVERY_URL: "https://id.example.test/.well-known/openid-configuration",
    });
    const profile = {
      id: "subject-1",
      sub: "subject-1",
      name: "Ada",
      email: "ada@example.test",
      picture: "https://example.test/ada.png",
      email_verified: true,
    };
    const mapped =
      await resolved.genericProviders[0]?.mapProfileToUser?.(profile);
    expect(mapped).toEqual({
      name: "Ada",
      email: "ada@example.test",
      image: "https://example.test/ada.png",
      emailVerified: true,
    });
  });
});
