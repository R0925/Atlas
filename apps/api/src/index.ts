import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { serve } from "@hono/node-server";
import { createApp } from "./app.js";
import { PlaceStore } from "./store.js";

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
const dataFile = resolve(process.cwd(), process.env.DATA_FILE ?? "data/places.json");
const store = new PlaceStore({ filePath: dataFile });
const app = createApp(store);

const server = serve({ fetch: app.fetch, port }, (info) => {
  console.log(`Atlas API listening on http://localhost:${info.port}`);
  console.log(`Stored ${store.count()} places in ${dataFile}`);
});

function shutdown(signal: string) {
  console.log(`\n${signal} received — closing Atlas API.`);
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 5000).unref();
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
