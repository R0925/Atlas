import { betterAuth } from "better-auth";
import { mongodbAdapter } from "better-auth/adapters/mongodb";
import type { MongoClient, Db } from "mongodb";
import type { MongoPlaceRepository } from "./repository.js";

export interface AtlasAuthOptions {
  client: MongoClient;
  db: Db;
  places: MongoPlaceRepository;
}

export function createAtlasAuth({ client, db, places }: AtlasAuthOptions) {
  const secret = process.env.BETTER_AUTH_SECRET?.trim() || undefined;
  if (process.env.NODE_ENV === "production" && (!secret || secret.length < 32)) {
    throw new Error("Set BETTER_AUTH_SECRET to a random value of at least 32 characters in production.");
  }

  const trustedOrigins = (process.env.WEB_ORIGIN ?? "http://localhost:3000")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
  const googleClientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const googleClientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();

  return betterAuth({
    appName: "Atlas",
    database: mongodbAdapter(db, { client, transaction: false }),
    secret: secret ?? "atlas-development-secret-change-before-deploy-2026",
    baseURL: process.env.BETTER_AUTH_URL ?? `http://localhost:${process.env.PORT ?? 4000}`,
    trustedOrigins,
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 8,
      maxPasswordLength: 128,
    },
    ...(googleClientId && googleClientSecret
      ? { socialProviders: { google: { clientId: googleClientId, clientSecret: googleClientSecret } } }
      : {}),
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
