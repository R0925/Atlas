import { betterAuth } from "better-auth";
import { mongodbAdapter } from "better-auth/adapters/mongodb";
import { genericOAuth } from "better-auth/plugins";
import type { MongoClient, Db } from "mongodb";
import { resolveOAuthConfig, type ResolvedOAuthConfig } from "./oauth.js";
import type { MongoPlaceRepository } from "./repository.js";

export interface AtlasAuthOptions {
  client: MongoClient;
  db: Db;
  places: MongoPlaceRepository;
  oauth?: ResolvedOAuthConfig;
}

export function createAtlasAuth({ client, db, places, oauth = resolveOAuthConfig() }: AtlasAuthOptions) {
  const secret = process.env.BETTER_AUTH_SECRET?.trim() || undefined;
  if (process.env.NODE_ENV === "production" && (!secret || secret.length < 32)) {
    throw new Error("Set BETTER_AUTH_SECRET to a random value of at least 32 characters in production.");
  }

  const trustedOrigins = (process.env.WEB_ORIGIN ?? "http://localhost:3000")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
  return betterAuth({
    appName: "Atlas",
    database: mongodbAdapter(db, { client, transaction: false }),
    secret: secret ?? "atlas-development-secret-change-before-deploy-2026",
    baseURL: process.env.BETTER_AUTH_URL ?? `http://localhost:${process.env.PORT ?? 4000}`,
    trustedOrigins,
    // Email/password remains available alongside the optional OAuth2 providers.
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 8,
      maxPasswordLength: 128,
    },
    socialProviders: oauth.socialProviders,
    plugins: oauth.genericProviders.length > 0 ? [genericOAuth({ config: oauth.genericProviders })] : [],
    account: {
      accountLinking: {
        enabled: true,
        // Existing Atlas accounts created before the OAuth2 migration may have
        // emailVerified=false. Trusted providers (Google/GitHub/configured OIDC)
        // are allowed to link by matching email; signing in with the provider
        // then marks the email verified.
        requireLocalEmailVerified: false,
        trustedProviders: oauth.providers.map((provider) => provider.id),
      },
    },
    advanced: {
      useSecureCookies: process.env.NODE_ENV === "production",
    },
    databaseHooks: {
      user: {
        create: {
          after: async (user) => {
            await places.ensureUser(user.id);
          },
        },
      },
    },
  });
}

export type AtlasAuth = ReturnType<typeof createAtlasAuth>;
