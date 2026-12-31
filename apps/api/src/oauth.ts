import type { GenericOAuthConfig } from "better-auth/plugins";

export type OAuthProviderIcon = "google" | "github" | "generic";

export interface OAuthProviderSummary {
  id: string;
  name: string;
  icon: OAuthProviderIcon;
}

export interface OAuthProviderCredentials {
  clientId: string;
  clientSecret: string;
}

export interface ResolvedOAuthConfig {
  providers: OAuthProviderSummary[];
  socialProviders: Record<string, OAuthProviderCredentials>;
  genericProviders: GenericOAuthConfig[];
}

type Env = Record<string, string | undefined>;

function envValue(env: Env, key: string): string | undefined {
  const value = env[key]?.trim();
  return value ? value : undefined;
}

function credentials(env: Env, prefix: string): OAuthProviderCredentials | null {
  const clientId = envValue(env, `${prefix}_CLIENT_ID`);
  const clientSecret = envValue(env, `${prefix}_CLIENT_SECRET`);
  return clientId && clientSecret ? { clientId, clientSecret } : null;
}

function firstString(profile: Record<string, unknown>, keys: string[]): string | undefined {
  for (const key of keys) {
    const value = profile[key];
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return undefined;
}

/**
 * Resolves OAuth2 providers from environment variables. Google and GitHub use
 * Better Auth's built-in providers; one extra OAuth2/OIDC provider can be
 * configured through the generic `OAUTH2_*` variables.
 */
export function resolveOAuthConfig(env: Env = process.env): ResolvedOAuthConfig {
  const providers: OAuthProviderSummary[] = [];
  const socialProviders: Record<string, OAuthProviderCredentials> = {};
  const genericProviders: GenericOAuthConfig[] = [];

  const google = credentials(env, "GOOGLE");
  if (google) {
    socialProviders.google = google;
    providers.push({ id: "google", name: "Google", icon: "google" });
  }

  const github = credentials(env, "GITHUB");
  if (github) {
    socialProviders.github = github;
    providers.push({ id: "github", name: "GitHub", icon: "github" });
  }

  const generic = credentials(env, "OAUTH2");
  if (generic) {
    const providerId = envValue(env, "OAUTH2_PROVIDER_ID") ?? "oauth2";
    if (!/^[a-z0-9][a-z0-9_-]*$/i.test(providerId)) {
      throw new Error("OAUTH2_PROVIDER_ID may only contain letters, numbers, hyphens, and underscores.");
    }
    if (providers.some((provider) => provider.id === providerId)) {
      throw new Error(`OAUTH2_PROVIDER_ID "${providerId}" conflicts with a built-in provider id.`);
    }

    const discoveryUrl = envValue(env, "OAUTH2_DISCOVERY_URL");
    const authorizationUrl = envValue(env, "OAUTH2_AUTHORIZATION_URL");
    const tokenUrl = envValue(env, "OAUTH2_TOKEN_URL");
    const userInfoUrl = envValue(env, "OAUTH2_USERINFO_URL");
    const hasManualEndpoints = Boolean(authorizationUrl && tokenUrl && userInfoUrl);
    if (!discoveryUrl && !hasManualEndpoints) {
      throw new Error(
        "Generic OAuth2 needs OAUTH2_DISCOVERY_URL, or all of OAUTH2_AUTHORIZATION_URL, OAUTH2_TOKEN_URL, and OAUTH2_USERINFO_URL.",
      );
    }

    const scopes = (envValue(env, "OAUTH2_SCOPES") ?? "openid profile email")
      .split(/[\s,]+/)
      .map((scope) => scope.trim())
      .filter(Boolean);
    const name = envValue(env, "OAUTH2_PROVIDER_NAME") ?? providerId;

    genericProviders.push({
      providerId,
      name,
      clientId: generic.clientId,
      clientSecret: generic.clientSecret,
      ...(discoveryUrl ? { discoveryUrl, requireIdTokenVerification: true } : {}),
      ...(authorizationUrl ? { authorizationUrl } : {}),
      ...(tokenUrl ? { tokenUrl } : {}),
      ...(userInfoUrl ? { userInfoUrl } : {}),
      scopes,
      pkce: envValue(env, "OAUTH2_PKCE")?.toLowerCase() !== "false",
      mapProfileToUser: (profile) => {
        const email = typeof profile.email === "string" ? profile.email : undefined;
        const emailVerifiedRaw = profile.email_verified ?? profile.emailVerified;
        return {
          name: firstString(profile, ["name", "preferred_username", "nickname"]) ?? email?.split("@")[0] ?? "Atlas traveler",
          email,
          image: firstString(profile, ["image", "picture", "avatar_url", "avatar"]),
          emailVerified: emailVerifiedRaw === true || emailVerifiedRaw === "true",
        };
      },
    });
    providers.push({ id: providerId, name, icon: "generic" });
  }

  return { providers, socialProviders, genericProviders };
}
