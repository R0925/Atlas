# Atlas

**A map of places worth remembering.** Atlas is a personal travel journal: drop places on a world map, keep field notes, move each one from *dreaming* to *planning* to *visited*, rate what you loved, and filter the collection when you are deciding where to go next.

It is a small monorepo: a **Next.js 16** frontend, a **Hono 5** REST API, and a shared TypeScript package that both sides use for validation, types, and stats.

## Features

- **Interactive map** — Leaflet with OpenStreetMap tiles, colour-coded pins per category, a label on the selected pin, fly-to animation, “fit all places”, and browser geolocation.
- **Add places three ways** — search a destination with autocomplete (OpenStreetMap Nominatim, proxied and cached by the API), type the details by hand, or enter **pin-drop mode** and click straight on the map.
- **Full journal workflow** — switch status (Dreaming / Planning / Visited), set a 1–5 star rating (cleared automatically when a place is not visited), write up to 2,000 characters of notes, edit anything, and delete with a confirmation step.
- **Find and filter** — free-text search across names, countries, and notes, status segments with counts, category chips, and a combined empty state with a “clear filters” shortcut.
- **Stats at a glance** — total places, countries, visited count, and average rating.
- **Server-rendered first paint** — the page fetches places on the server and falls back to a client retry with a friendly error state if the API is not up yet.
- **Works on phones and desktops** — on small screens the map goes full-bleed and the sidebar becomes a draggable bottom-sheet drawer with three snap points (peek, mid, expanded). Drag the handle, tap it, or use the keyboard to uncover more of the map or more of the list; the detail view becomes a sheet as well.
- **English and Persian, with full RTL** — every route lives under `/en` or `/fa`, and a language pill in the top bar switches between them. Persian mirrors the whole layout (sidebar, map tools, detail sheet, modal, toasts), uses Persian digits, the Solar Hijri calendar for dates, and sends `lang=fa` to destination search so suggestions come back in Persian. The choice is remembered in a cookie; visiting `/` redirects to the preferred language (cookie first, then `Accept-Language`, default English).
- **Seeded and persistent** — the API seeds 14 starter places on first run and writes every change atomically to a JSON file.

## Tech stack

| Layer | Choice |
| --- | --- |
| Frontend | Next.js `16.5.3` (App Router, Turbopack, `proxy.ts`), React `19.3.1`, Tailwind CSS v4, Leaflet 1.9 + react-leaflet 5, lucide-react, Fontsource (Fraunces + Manrope + Vazirmatn), hand-rolled typed dictionaries with `Intl` formatting |
| Backend | Hono `5.0.6` on `@hono/node-server`, Zod validation, JSON-file store |
| Shared | `@atlas/shared` — Zod schemas, TypeScript types, category/status metadata, `calculateStats`, `normalizePlaceInput` |
| Tooling | pnpm workspaces, Turborepo, TypeScript 5.9, ESLint 9, Vitest 5 |

## Project structure

```
.
├── apps
│   ├── api                      # Hono REST API (port 4000)
│   │   ├── src
│   │   │   ├── app.ts           # createApp(): routes, CORS, error handling
│   │   │   ├── index.ts         # server entry, env loading, graceful shutdown
│   │   │   ├── store.ts         # PlaceStore: validation, filtering, atomic JSON persistence
│   │   │   ├── seed.ts          # 14 starter places
│   │   │   ├── geocode.ts       # Nominatim proxy with per-language in-memory cache
│   │   │   └── errors.ts        # ApiError + Zod → 422 mapping
│   │   ├── tests
│   │   │   ├── api.test.ts      # 18 Vitest tests against app.request()
│   │   │   └── geocode.test.ts  # Nominatim language + cache tests
│   │   └── data/                # places.json is created here at runtime (gitignored)
│   └── web                      # Next.js App Router frontend (port 3000)
│       ├── app
│       │   ├── [locale]         # root layout (lang/dir, fonts, provider, metadata), page, loading, not-found, [...rest]
│       │   ├── global-not-found.tsx  # bilingual 404 for paths outside a locale
│       │   ├── globals.css      # theme, LTR/RTL adjustments, Leaflet overrides
│       │   └── icon.svg
│       ├── proxy.ts             # locale redirects + atlas.locale cookie
│       ├── components
│       │   ├── AtlasApp.tsx     # client state: filters, selection, pin mode, modals, toasts
│       │   ├── Sidebar.tsx      # brand, stats, search, filters, place cards
│       │   ├── MapView.tsx      # Leaflet map, markers, map tools (client-only, ssr: false)
│       │   ├── PlaceDetail.tsx  # selected place panel: status, rating, notes, edit/delete
│       │   ├── PlaceModal.tsx   # create/edit dialog with destination autocomplete
│       │   ├── LanguageSwitcher.tsx
│       │   ├── CategoryIcon.tsx
│       │   └── BrandMark.tsx
│       ├── lib
│       │   ├── i18n/            # config + Accept-Language parser, translate helpers, en/fa dictionaries, client provider
│       │   ├── sheet.ts         # mobile drawer snap heights + flick/nearest snap selection
│       │   ├── useSheetDrawer.ts # pointer-driven drawer state, writes --atlas-sheet-height
│       │   ├── api.ts, format.ts, errors.ts, validation.ts, ui.ts
│       ├── tests                # 41 Vitest tests (i18n, formatting, API client, drawer snaps)
│       └── next.config.ts       # /backend/* → API_URL rewrite, globalNotFound
└── packages
    └── shared                   # @atlas/shared (compiled to dist/ with tsc)
```

## Getting started

Requirements: **Node.js ≥ 20.12** (the `.env` loading uses `process.loadEnvFile` when available; the declared minimum is 20.9) and **pnpm 11** (`corepack enable` picks up the pinned `pnpm@11.3.0`).

```bash
pnpm install
pnpm dev
```

Open <http://localhost:3000>. That is all: no environment variables or database setup are needed. `/` sends you to `/en` or `/fa` based on your `atlas.locale` cookie or your browser’s `Accept-Language` header.

- Web: <http://localhost:3000/en> · <http://localhost:3000/fa>. Any other path is redirected to its localized version, and unknown paths render a localized 404.
- API: <http://localhost:4000> (see `GET /` for the endpoint index)
- Data: `apps/api/data/places.json`, seeded with 14 places on first start. Delete the file and restart the API to start fresh.

The browser talks to the API through the Next.js rewrite at `/backend/*`, so there is no CORS setup in the browser and the API port can move by changing one variable.

### Production-style run

```bash
pnpm build
pnpm start
```

`pnpm start` runs Turbo's `start` task for the API (`node dist/index.js`) and the web app (`next start`), and depends on `build`. Because Next.js bakes rewrites into the build, set `API_URL` **before** `pnpm build` if the API does not live at `http://localhost:4000`.

## Scripts

Run from the repo root:

| Command | What it does |
| --- | --- |
| `pnpm dev` | Builds `@atlas/shared`, then runs API (`tsx watch`), web (`next dev`), and shared types (`tsc --watch`) together |
| `pnpm build` | Builds shared → API (`tsc`) → web (`next build`) in dependency order |
| `pnpm start` | Starts the built API and web apps |
| `pnpm typecheck` | `tsc --noEmit` across all packages |
| `pnpm lint` | ESLint for the web app, TypeScript checks for the API and shared package |
| `pnpm test` | API tests and web tests with Vitest |
| `pnpm check` | `typecheck` → `lint` → `test` → `build`, run sequentially |

`pnpm check` runs its steps in sequence rather than in parallel because `next build` and `tsc` both read the generated `.next` types.

Handy filters: `pnpm --filter @atlas/api test`, `pnpm --filter @atlas/web lint`, `pnpm --filter @atlas/api dev`.

## Configuration

Every value is optional. Copy `.env.example` to `.env` at the repo root to change any of them; real environment variables always take precedence.

| Variable | Used by | Default | Notes |
| --- | --- | --- | --- |
| `PORT` | API | `4000` | Port the Hono server listens on |
| `DATA_FILE` | API | `./data/places.json` | Relative paths resolve from `apps/api` |
| `WEB_ORIGIN` | API | `http://localhost:3000` | Comma-separated origins allowed for direct CORS calls |
| `API_URL` | Web (server + rewrite) | `http://localhost:4000` | Upstream API for SSR fetch and `/backend/*`; baked into the build for production |
| `NEXT_PUBLIC_API_BASE` | Web (browser) | `/backend` | Base URL for browser API calls. Set in `apps/web/.env.local` or the shell if not using the proxy |

Env files are read in this order: real environment variables, then `apps/api/.env` (API only) or `apps/web/.env.local` (Next.js standard), then the root `.env`. `NEXT_PUBLIC_API_BASE` should not be put in the root `.env`, because Next.js inlines `NEXT_PUBLIC_*` variables from the web app's own env files at build time.

All five variables are declared in `turbo.json` under `globalEnv`, so shell values pass through Turbo's strict environment mode, and the env files are listed under `globalDependencies`. Changing a value or file changes the build hash, so the next `pnpm build` or `pnpm start` rebuilds the web app with the new `API_URL` instead of reusing a stale rewrite.

## API reference

Base URL `http://localhost:4000` (or `http://localhost:3000/backend` through the web app). Request and response bodies are JSON. Successful responses wrap payloads in `data`; errors look like:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Please check the highlighted fields.",
    "details": { "name": ["Give this place a name"] }
  }
}
```

| Method & path | Description |
| --- | --- |
| `GET /` | Service name and endpoint list |
| `GET /health` | `{ status: "ok", places, uptime }` |
| `GET /api/places` | List places. Optional query params: `q` (matches name, country, notes), `category`, `status`, `country`. Returns `{ data, meta: { total, filtered } }`, most recently updated first |
| `POST /api/places` | Create a place. Returns `201` with `{ data }` and a `Location` header |
| `GET /api/places/:id` | Fetch one place |
| `PATCH /api/places/:id` | Update any subset of mutable fields. Returns `{ data }` |
| `DELETE /api/places/:id` | Remove a place. Returns `204` |
| `GET /api/stats` | Aggregate stats: totals by status and category, distinct countries, average rating |
| `GET /api/geocode?q=&lang=` | Destination search (`q` 2–120 chars, optional `lang=en|fa`, default `en`). Returns up to 5 `{ name, displayName, country, lat, lng }` results from OpenStreetMap Nominatim, requested with that `accept-language` and cached in memory per language (up to 100 searches) |

Status codes: `400` invalid JSON, `404` unknown place or route, `422` validation failure with field `details`, `502` when the geocoding upstream is unavailable.

### Place shape

```jsonc
{
  "id": "uuid",
  "name": "Kyoto",            // 1–80 chars, trimmed
  "country": "Japan",         // up to 80 chars, may be empty
  "category": "culture",      // beach | mountain | city | culture | nature | food
  "status": "visited",        // dreaming | planned | visited
  "notes": "…",               // up to 2,000 chars
  "lat": 35.0116,             // -90..90
  "lng": 135.7681,            // -180..180
  "rating": 5,                // 1–5 integer or null; must be null unless status is "visited"
  "createdAt": "2026-03-03T10:00:00.000Z",
  "updatedAt": "2026-03-03T10:00:00.000Z"
}
```

The same Zod schemas in `packages/shared` drive API validation, the web form, and the shared stats helper, so the two sides cannot drift.

## How it works

1. `proxy.ts` makes the locale part of every URL. It redirects unprefixed paths to `/en/...` or `/fa/...`, remembers the active locale in the `atlas.locale` cookie, and stays out of the way of `/backend`, `/_next`, and static files. `app/[locale]/layout.tsx` is the root layout: it renders `<html lang dir>`, loads the fonts (Fraunces + Manrope for Latin, Vazirmatn for Persian), builds localized metadata, and wraps the app in `I18nProvider`.
2. `app/[locale]/page.tsx` is a dynamic server component. It fetches `GET {API_URL}/api/places` with a 4-second timeout and hands the list to the client-side `AtlasApp`. If the API is unreachable the page still renders; `AtlasApp` retries from the browser and shows an error state with a retry button if it still fails. Below 1024px the map fills the viewport and `useSheetDrawer` turns the sidebar into a three-stop bottom sheet (peek / mid / expanded), writing its live height to the `--atlas-sheet-height` CSS variable so the sheet, floating map tools, attribution, and Leaflet fit padding all stay in sync; selecting a place from an expanded drawer settles it back to mid so the map and pin are visible.
3. **Translations** are plain typed objects in `lib/i18n/dictionaries/` (`en.ts` is the source of truth; `fa.ts` must match its keys). Components read strings, plurals, numbers, dates, ratings, and coordinates from `useI18n()`, so a missing key or a placeholder mismatch is caught by the type checker or the i18n tests. Place names, countries, and notes are user content and stay exactly as entered. Layout mirroring uses logical Tailwind utilities (`ps`/`pe`, `ms`/`me`, `start`/`end`), with a few `[dir="rtl"]` rules in `globals.css` for Leaflet, which always stays LTR internally.
4. `AtlasApp` owns filters, selection, pin-drop mode, modal state, and toasts. The sidebar filters the loaded list instantly; stats are derived from the full list.
5. Mutations go through `lib/api.ts` to `/backend/api/...`, which Next.js rewrites to the Hono API. `PlaceModal` validates with the shared schema before submitting, localizes both client issues and API field errors, and passes the active locale to destination search.
6. `MapView` is loaded dynamically with `ssr: false` because Leaflet needs `window`. Pins are `divIcon`s built from the category icons; clicking a pin or a sidebar card selects the place and flies the map to it.
7. `PlaceStore` keeps places in memory and persists the full list to `places.json` on every write by writing a temporary file and renaming it over the original, so a crash cannot leave a half-written file. If the file is missing it seeds the starter places; if it is corrupt it fails loudly rather than silently discarding data.

## Testing

```bash
pnpm test
```

- `apps/api/tests/api.test.ts` — 18 tests covering service routes, CRUD, validation, filtering, stats, persistence (write and reload), geocoding (success, language forwarding, validation, upstream failure), and error envelopes. Tests run against the Hono app in-process with an in-memory or temporary-file store.
- `apps/api/tests/geocode.test.ts` — 1 test checking that `accept-language` reaches Nominatim and that cache entries are kept separate per language.
- `apps/web/tests/` — 41 tests: `i18n.test.ts` (dictionary key/placeholder parity, interpolation, plurals and digits, `Accept-Language` and cookie negotiation, path switching, localized validation), `format.test.ts` (English and Persian coordinates, numbers, ratings, dates), `api.test.ts` (request shapes including the geocode `lang` param, `204` handling, error mapping, network failures, abort propagation), and `sheet.test.ts` (drawer snap heights on tall and short viewports, flick direction, nearest-snap releases).

Browser flows (add via autocomplete, edit, status and rating changes, delete confirmation, filters, pin-drop mode, language switching, desktop and mobile layouts in both LTR and RTL, and the mobile drawer's drag, flick, tap, keyboard and list-scroll behaviour) were also verified manually in headless Chrome.

## Notes and limits

- **Storage** is a single JSON file behind a single Node process. That is deliberate for a personal journal and a zero-setup demo; swapping `PlaceStore` for a database means re-implementing one small class.
- **Map tiles** come from OpenStreetMap’s standard tile servers, which are fine for development and light personal use. Point `TileLayer` in `MapView.tsx` at a commercial provider (Mapbox, MapTiler, Stadia, CARTO, …) before running real traffic.
- **Geocoding** uses the public Nominatim service through the API, with an in-memory cache of the 100 most recent searches per language. It requires outbound network access; when it is unavailable the app falls back to manual coordinates or dropping a pin. Review [Nominatim’s usage policy](https://operations.osmfoundation.org/policies/nominatim/) for anything beyond personal use.
- **Languages** are English and Persian. The UI chrome is translated; seeded and user-entered place content (names, countries, notes) is shown as stored. Adding a language means adding a dictionary in `lib/i18n/dictionaries/`, a `LOCALE_META` entry, and (if it is RTL) checking the mirrored utilities.
- **No authentication.** Atlas is designed as a personal, local-first journal; anyone who can reach the API can read and change places.
