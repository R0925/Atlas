import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { MongoClient } from "mongodb";
import { serve } from "@hono/node-server";
import { createAtlasAuth } from "./auth.js";
import { createApp } from "./app.js";
import { resolveOAuthConfig } from "./oauth.js";
import { MongoPlaceImageRepository } from "./images.js";
import { MongoAvatarRepository } from "./avatars.js";
import { MongoCredentialRepository } from "./credentials.js";
import { MongoPlaceRepository } from "./repository.js";
import { MongoPlaceVideoRepository } from "./videos.js";

/*
 * Optional env files, in order of preference: real environment variables, then
 * apps/api/.env, then the repo-root .env. Missing files are simply skipped.
 */
if (typeof process.loadEnvFile === "function") {
  for (const file of [resolve(process.cwd(), ".env"), resolve(process.cwd(), "../../.env")]) {
    if (existsSync(file)) process.loadEnvFile(file);
  }
}

const port = Number(process.env.PORT ?? 4000);
const mongoUri = process.env.MONGODB_URI ?? "mongodb://127.0.0.1:27017/atlas_journal";
const client = new MongoClient(mongoUri);

async function connectToMongo(): Promise<void> {
  const maxAttempts = 10;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      await client.connect();
      return;
    } catch (error) {
      if (attempt === maxAttempts) throw error;
      const message = error instanceof Error ? error.message : "connection failed";
      const delay = Math.min(attempt * 1000, 5000);
      console.warn(`[mongo] Connection attempt ${attempt}/${maxAttempts} failed (${message}); retrying in ${delay / 1000}s.`);
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }
}

try {
  await connectToMongo();
  const db = client.db();
  const places = new MongoPlaceRepository({
    db,
    legacyFilePath: resolve(process.cwd(), process.env.DATA_FILE ?? "data/places.json"),
  });
  await places.ensureIndexes();
  const oauth = resolveOAuthConfig();
  const auth = createAtlasAuth({ client, db, places, oauth });
  const images = new MongoPlaceImageRepository(db);
  const videos = new MongoPlaceVideoRepository(db);
  const avatars = new MongoAvatarRepository(db);
  const credentials = new MongoCredentialRepository(db);
  const app = createApp(places, {
    auth,
    oauthProviders: oauth.providers,
    images,
    videos,
    avatars,
    credentials,
  });
  const server = serve({ fetch: app.fetch, port }, (info) => {
    console.log(`Atlas API listening on http://localhost:${info.port}`);
    console.log(`Connected to MongoDB database "${db.databaseName}" at ${mongoUri.replace(/:\/\/[^@/]+@/, "://[redacted]@")}`);
  });

  function shutdown(signal: string) {
    console.log(`\n${signal} received — closing Atlas API.`);
    server.close(() => {
      void client.close().finally(() => process.exit(0));
    });
    setTimeout(() => process.exit(1), 5000).unref();
  }

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
} catch (error) {
  await client.close().catch(() => undefined);
  console.error("Could not connect to MongoDB or initialize Atlas:", error);
  process.exitCode = 1;
}
