# Atlas

**A map of places worth remembering.** Atlas is a private travel journal: create an account, drop places on a world map, keep field notes, move each one from *dreaming* to *planning* to *visited*, rate what you loved, and filter your collection when you are deciding where to go next.

It is a small monorepo: a **Next.js 16** frontend, a **Hono 5** REST API, and a shared TypeScript package that both sides use for validation, types, and stats.

## Features

- **Interactive map** — Leaflet with OpenStreetMap tiles, colour-coded pins per category, a label on the selected pin, fly-to animation, “fit all places”, and browser geolocation.
- **Add places three ways** — search a destination with autocomplete (OpenStreetMap Nominatim, proxied and cached by the API), type the details by hand, or enter **pin-drop mode** and click straight on the map.
- **Full journal workflow** — switch status (Dreaming / Planning / Visited), set a 1–5 star rating (cleared automatically when a place is not visited), write structured field notes (titles, headings, paragraphs, bulleted/numbered lists, checklists, and quotes) up to 10,000 characters, attach up to 24 photos and 12 videos per place in a gallery, edit anything, and delete with a confirmation step.
- **Themes** — switch the whole app between **Atlas Classic** and **Cozy Vintage** from the profile menu (and the top bar on the sign-in screen). The choice is saved in the `atlas.theme` cookie and applied before first paint.
- **Find and filter** — free-text search across names, countries, and notes, status segments with counts, category chips, and a combined empty state with a “clear filters” shortcut.
- **Trips & chapters** — group places into named, optionally dated chapters with notes and a cover photo chosen from any stop's gallery. Reorder the route stops, see stop/visited/distance totals and a timeline, and view the chapter's route drawn across the map.
- **Scrapbook timeline** — a chronological journal tab grouping places and chapters by month and year (in the active language's calendar), with paper-textured cards, tape/stamp accents, field-note excerpts, and one-tap jump to the matching place or chapter on the map.
- **Stats at a glance** — total places, countries, visited count, and average rating.
- **Private accounts** — sign up and sign in with a name, email, and password, or continue with Google, GitHub, or a generic OAuth2/OIDC provider configured on the server. Better Auth stores password hashes, linked OAuth accounts, and expiring sessions in MongoDB. Each account has a profile where you can change your display name, change or set a password (OAuth-only accounts can add one), and upload or remove a private avatar (stored in GridFS). Every place API request is scoped to the signed-in user, and logged-out visitors never receive journal data.
- **Works on phones and desktops** — on small screens the map goes full-bleed and the sidebar becomes a draggable bottom-sheet drawer with three snap points (peek, mid, expanded). Drag the handle, tap it, or use the keyboard to uncover more of the map or more of the list; the detail view becomes a sheet as well.
- **English and Persian, with full RTL** — every route lives under `/en` or `/fa`, and a language pill in the top bar switches between them. Persian mirrors the whole layout (sidebar, map tools, detail sheet, modal, toasts), uses Persian digits, the Solar Hijri calendar for dates, and sends `lang=fa` to destination search so suggestions come back in Persian. The choice is remembered in a cookie; visiting `/` redirects to the preferred language (cookie first, then `Accept-Language`, default English).
- **Installable PWA & Android-ready TWA** — a web manifest, maskable icons, offline fallback page, production service worker, and Digital Asset Links endpoint are included so Atlas can be installed as a PWA or packaged as a Trusted Web Activity for Android stores.
- **MongoDB-backed private journals** — new accounts start empty. The first account receives the existing `apps/api/data/places.json` places (including your additions); the importer reads that file without changing or deleting it.

## Tech stack

| Layer | Choice |
| --- | --- |
| Frontend | Next.js `16.5.3` (App Router, Turbopack, `proxy.ts`), React `19.3.1`, Tailwind CSS v4, Leaflet 1.9 + react-leaflet 5, `react-multi-date-picker` + `react-date-object` (Gregorian/Jalali), lucide-react, Fontsource (Fraunces + Manrope + Vazirmatn), hand-rolled typed dictionaries with `Intl` formatting |
| Backend | Hono `5.0.6` on `@hono/node-server`, Better Auth `1.7`, Zod validation, MongoDB Node driver `6`, MongoDB `6+` with GridFS photo and video storage |
| Shared | `@atlas/shared` — Zod schemas and types for places and trips, category/status metadata, `calculateStats`, `normalizePlaceInput`, `sortTrips`, `tripDurationDays`, `routeDistanceKm` |
| Tooling | pnpm workspaces, Turborepo, TypeScript 5.9, ESLint 9, Vitest 5 |

## Project structure

```
.
├── apps
│   ├── api                      # Hono REST API (port 4000)
│   │   ├── src
│   │   │   ├── app.ts           # authenticated routes, CORS, error handling
│   │   │   ├── auth.ts          # Better Auth email/password + OAuth2 configuration + MongoDB adapter
│   │   │   ├── oauth.ts         # Google/GitHub/generic OAuth2 provider resolution from env
│   │   │   ├── avatars.ts       # private GridFS avatar storage (userAvatars bucket)
│   │   │   ├── index.ts         # Mongo connection, server entry, graceful shutdown
│   │   │   ├── repository.ts    # user-scoped Mongo journals/trips + first-account import
│   │   │   ├── images.ts        # ownership-scoped GridFS photo gallery
│   │   │   ├── videos.ts        # ownership-scoped GridFS video gallery
│   │   │   ├── store.ts         # in-memory/JSON PlaceStore used by API tests
│   │   │   ├── seed.ts          # 14-place in-memory fixture for API tests
│   │   │   ├── geocode.ts       # Nominatim proxy with per-language in-memory cache
│   │   │   └── errors.ts        # ApiError + Zod → 422 mapping
│   │   ├── tests
│   │   │   ├── api.test.ts      # authenticated routes, per-user access, CRUD and validation
│   │   │   ├── oauth.test.ts    # OAuth2 env resolution and provider config tests
│   │   │   └── geocode.test.ts  # Nominatim language + cache tests
│   │   └── data/                # legacy places.json import source (gitignored; never modified)
│   └── web                      # Next.js App Router frontend (port 3000)
│       ├── app
│       │   ├── [locale]         # root layout (lang/dir, fonts, provider, metadata), page, loading, not-found, [...rest]
│       │   ├── api/assetlinks/route.ts # serves /.well-known/assetlinks.json for Android TWA verification
│       │   ├── manifest.ts      # web app manifest (standalone display, icons, theme colors)
│       │   ├── global-not-found.tsx  # bilingual 404 for paths outside a locale
│       │   ├── globals.css      # theme, LTR/RTL adjustments, Leaflet overrides
│       │   └── icon.svg
│       ├── proxy.ts             # locale redirects + atlas.locale cookie
│       ├── components
│       │   ├── AtlasApp.tsx     # private journal UI: filters, selection, pin mode, modals, toasts
│       │   ├── AuthGate.tsx     # localized OAuth2/email sign-in and session gate
│       │   ├── ProfileModal.tsx # profile photo upload and display-name editor
│       │   ├── Sidebar.tsx      # brand, stats, Places/Chapters/Timeline tabs, filters, place and trip cards
│       │   ├── TimelineView.tsx # scrapbook-style month/year journal of places and chapters
│       │   ├── MapView.tsx      # Leaflet map, markers, active route line, map tools (client-only, ssr: false)
│       │   ├── PlaceDetail.tsx  # selected place panel: status, rating, notes, gallery, edit/delete
│       │   ├── PlaceModal.tsx   # create/edit dialog with destination autocomplete
│       │   ├── RichNotesEditor.tsx # block-based field notes editor (titles, paragraphs, lists, checklists)
│       │   ├── NotesView.tsx    # read-only structured notes with tappable checklists
│       │   ├── TripDetail.tsx   # chapter panel: cover, timeline, stats, route, edit/delete
│       │   ├── TripModal.tsx    # create/edit chapter dialog with stop ordering and cover picker
│       │   ├── AtlasDatePicker.tsx # Gregorian/LTR and Jalali/RTL date picker
│       │   ├── TripCover.tsx    # chapter cover photo with gradient fallback
│       │   ├── LanguageSwitcher.tsx
│       │   ├── ServiceWorkerRegister.tsx # registers /sw.js in production
│       │   ├── ThemeSwitcher.tsx
│       │   ├── CategoryIcon.tsx
│       │   └── BrandMark.tsx
│       ├── lib
│       │   ├── i18n/            # config + Accept-Language parser, translate helpers, en/fa dictionaries, client provider
│       │   ├── theme/           # client ThemeProvider (cookie persistence + data-theme)
│       │   ├── themes.ts        # theme registry, metadata, swatches, cookie parser
│       │   ├── auth.ts          # same-origin session, provider-list and OAuth2 sign-in/sign-out client
│       │   ├── sheet.ts         # mobile drawer snap heights + flick/nearest snap selection
│       │   ├── useSheetDrawer.ts # pointer-driven drawer state, writes --atlas-sheet-height
│       │   ├── timeline.ts      # chronological journal grouping, month/day formatting, note excerpts
│       │   ├── api.ts, assetlinks.ts, calendar.ts, format.ts, notes.ts, errors.ts, validation.ts, ui.ts
│       ├── public
│       │   ├── icons/           # 192/512 PWA icons + maskable icon + Apple touch icon
│       │   ├── offline.html     # bilingual offline fallback
│       │   └── sw.js            # single-purpose service worker (static assets + offline page)
│       ├── tests                # 80 Vitest tests (OAuth2 auth, i18n, themes, formatting, timeline, calendar, notes, API client, drawer snaps, PWA asset links, tour)
│       └── next.config.ts       # assetlinks + /backend/* → API_URL rewrites, globalNotFound
└── packages
    └── shared                   # @atlas/shared (compiled to dist/ with tsc)
```

## Getting started

Requirements: **Node.js ≥ 20.12**, **pnpm 11** (`corepack enable` picks up the pinned `pnpm@11.3.0`), and a running **MongoDB 6+** server.

```bash
pnpm install
pnpm dev
```

Start MongoDB, optionally copy `.env.example` to `.env`, then run `pnpm dev` and open <http://localhost:3000>. Local defaults use `mongodb://127.0.0.1:27017/atlas_journal`. `/` sends you to `/en` or `/fa` based on your `atlas.locale` cookie or your browser’s `Accept-Language` header. The app opens on a localized OAuth2 sign-in screen; place data stays hidden until login.

- Web: <http://localhost:3000/en> · <http://localhost:3000/fa>. Any other path is redirected to its localized version, and unknown paths render a localized 404.
- API: <http://localhost:4000> (see `GET /` for the endpoint index)
- Database: MongoDB database `atlas_journal` by default. The first registered account imports the existing `apps/api/data/places.json` (read-only); subsequent accounts start with an empty journal. The JSON file remains untouched.

The browser talks to the API through the Next.js rewrite at `/backend/*`, so there is no CORS setup in the browser and the API port can move by changing one variable.

### Production-style run

```bash
pnpm build
pnpm start
```

`pnpm start` runs Turbo's `start` task for the API (`node dist/start.js`, production mode) and the web app (`next start`), and depends on `build`. Set `BETTER_AUTH_SECRET` to a random value before starting, and set `API_URL` **before** `pnpm build` if the API does not live at `http://localhost:4000`.

## PWA and Android TWA

Atlas ships with a web manifest at `/manifest.webmanifest`, PNG icons in `apps/web/public/icons/`, an offline fallback at `/offline.html`, and a service worker at `/sw.js`. The worker only caches public static assets, icons, the manifest, and the offline page; authenticated pages, `/api/*`, `/backend/*`, media, and range requests always go to the network so private journal content never comes from a shared cache. `ServiceWorkerRegister` registers it only in production builds; in development it automatically unregisters any previously installed Atlas worker and clears its caches so switching between `pnpm start` and `pnpm dev` cannot leave stale chunks behind. Static chunk requests are network-first with a cache fallback, and `/sw.js` is served with no-cache headers.

To publish as a Trusted Web Activity:

1. Deploy the web app and API over HTTPS with production env values (`API_URL`, `WEB_ORIGIN`, `BETTER_AUTH_URL`, `BETTER_AUTH_SECRET`) and register the production callback URLs for every OAuth2 provider you enable.
2. Confirm `/manifest.webmanifest`, `/sw.js`, `/offline.html`, and all icons load from the production domain.
3. Set `ANDROID_PACKAGE_NAME` (for example `com.atlas.journal`) and `ANDROID_SHA256_CERT_FINGERPRINTS` in the web deployment environment. Use the Play App Signing SHA-256 fingerprint from Play Console → App integrity; comma-separate extra fingerprints such as a local upload key if needed.
4. Verify `https://your-domain/.well-known/assetlinks.json` returns the expected package name and fingerprints. The file is generated by `apps/web/app/api/assetlinks/route.ts` and exposed through a Next.js rewrite; it returns `[]` until at least one valid fingerprint is configured.
5. Package the app with Bubblewrap (Java and the Android SDK are required):

```bash
npx @bubblewrap/cli init --manifest https://your-domain/manifest.webmanifest
# Answer the prompts: package ID, app name, signing key, icon paths, etc.
npx @bubblewrap/cli build
```

Use the package ID from `ANDROID_PACKAGE_NAME`, keep display mode `standalone`, and point the launcher icon at `https://your-domain/icons/icon-512.png` (maskable icon at `https://your-domain/icons/maskable-512.png`). Upload the generated `.aab` to Google Play; for third-party Android stores use an APK build from the same project. Internal test the TWA on a real device and confirm it opens without browser chrome (if it shows a Custom Tab, recheck the Asset Links fingerprint and that the file is publicly reachable).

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

Copy `.env.example` to `.env` at the repo root to configure MongoDB and authentication; real environment variables always take precedence. `MONGODB_URI` can be omitted for the local default, but MongoDB itself must be running.

| Variable | Used by | Default | Notes |
| --- | --- | --- | --- |
| `PORT` | API | `4000` | Port the Hono server listens on |
| `MONGODB_URI` | API | `mongodb://127.0.0.1:27017/atlas_journal` | MongoDB connection string; use a different database name to keep environments separate |
| `BETTER_AUTH_SECRET` | API | development-only fallback | Set a random secret of at least 32 characters in production (`openssl rand -base64 32`) |
| `BETTER_AUTH_URL` | API | `http://localhost:4000` | Optional external auth API URL, e.g. behind a reverse proxy |
| `DATA_FILE` | API | `./data/places.json` | Legacy import source; relative paths resolve from `apps/api`; read only, imported for the first account only |
| `WEB_ORIGIN` | API | `http://localhost:3000` | Comma-separated trusted browser origins for Better Auth and direct CORS calls |
| `GOOGLE_CLIENT_ID` · `GOOGLE_CLIENT_SECRET` | API | unset | OAuth2 Google credentials. Set both to show the Google button; authorize `{BETTER_AUTH_URL}/api/auth/callback/google` in Google Cloud |
| `GITHUB_CLIENT_ID` · `GITHUB_CLIENT_SECRET` | API | unset | OAuth2 GitHub credentials. Set both to show the GitHub button; callback `{BETTER_AUTH_URL}/api/auth/callback/github` |
| `OAUTH2_PROVIDER_ID` · `OAUTH2_PROVIDER_NAME` | API | `oauth2` · provider ID | Generic OAuth2/OIDC provider id (letters, numbers, `-`, `_`) and display name |
| `OAUTH2_CLIENT_ID` · `OAUTH2_CLIENT_SECRET` | API | unset | Generic OAuth2/OIDC credentials; callback `{BETTER_AUTH_URL}/api/auth/callback/{OAUTH2_PROVIDER_ID}` |
| `OAUTH2_DISCOVERY_URL` | API | unset | OIDC discovery document; alternatively set `OAUTH2_AUTHORIZATION_URL`, `OAUTH2_TOKEN_URL`, and `OAUTH2_USERINFO_URL` |
| `OAUTH2_SCOPES` · `OAUTH2_PKCE` | API | `openid profile email` · `true` | Space/comma-separated scopes and PKCE toggle for the generic provider |
| `API_URL` | Web (rewrite) | `http://localhost:4000` | Upstream API for `/backend/*`; baked into the build for production |
| `NEXT_PUBLIC_API_BASE` | Web (browser) | `/backend` | Same-origin base URL for browser API/auth calls; set in `apps/web/.env.local` only if not using the proxy |
| `ANDROID_PACKAGE_NAME` | Web (asset links) | `com.atlas.journal` | Android package ID used in `/.well-known/assetlinks.json` |
| `ANDROID_SHA256_CERT_FINGERPRINTS` | Web (asset links) | unset | Comma-separated SHA-256 signing certificate fingerprints for TWA verification |

Env files are read in this order: real environment variables, then `apps/api/.env` (API only) or `apps/web/.env.local` (Next.js standard), then the root `.env`. `NEXT_PUBLIC_API_BASE` should not be put in the root `.env`, because Next.js inlines `NEXT_PUBLIC_*` variables from the web app's own env files at build time.

Runtime variables are declared in `turbo.json` under `globalEnv`, so shell values pass through Turbo's strict environment mode; env files are listed under `globalDependencies`. Changing `API_URL` changes the build hash so the web rewrite is rebuilt. Never commit a real `BETTER_AUTH_SECRET`.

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
| `GET /health` | `{ status: "ok", uptime }` |
| `POST /api/auth/sign-up/email` · `POST /api/auth/sign-in/email` | Create an account or sign in with name, email, and password; starts a session |
| `POST /api/auth/sign-in/social` · `GET /api/auth/callback/:provider` | Start and complete the OAuth2 authorization-code flow; the callback sets an HttpOnly session cookie |
| `GET /api/auth/get-session` · `POST /api/auth/sign-out` | Read the current session or clear it |
| `GET /api/profile` · `PATCH /api/profile` | Read the signed-in profile (including whether it has a password) or update its display name |
| `POST /api/profile/password` | Change the password (requires the current one) or set a first password for an OAuth-only account |
| `POST /api/profile/avatar` · `GET /api/profile/avatar/:avatarId` · `DELETE /api/profile/avatar` | Upload (JPEG/PNG/GIF/WebP/AVIF, max 8 MB), serve, or remove the signed-in user's GridFS avatar |
| `GET /api/auth/providers` | Public list of enabled OAuth2 providers (`{ providers: [{ id, name, icon }] }`; no credentials returned) |
| `GET /api/places` | **Requires a session.** List only the signed-in user's places. Optional query params: `q`, `category`, `status`, `country` |
| `POST /api/places` · `GET /api/places/:id` · `PATCH /api/places/:id` · `DELETE /api/places/:id` | **Requires a session.** Create/read/update/delete places belonging to the signed-in user |
| `GET /api/places/:id/images` · `POST /api/places/:id/images` · `GET/DELETE /api/places/:id/images/:imageId` | **Requires a session.** Manage that place's photos; uploads accept JPEG, PNG, GIF, WebP or AVIF, up to 8 MB each and 24 per place |
| `GET /api/places/:id/videos` · `POST /api/places/:id/videos` · `GET/DELETE /api/places/:id/videos/:videoId` | **Requires a session.** Manage that place's videos; uploads accept MP4, WebM, MOV or OGG, up to 100 MB each and 12 per place. Media reads support single byte ranges for seeking |
| `GET /api/trips` · `POST /api/trips` · `GET /api/trips/:id` · `PATCH /api/trips/:id` · `DELETE /api/trips/:id` | **Requires a session.** List/create/read/update/delete the signed-in user's chapters. A chapter has a name, optional start/end dates, notes, an ordered list of owned place IDs, and an optional cover photo from one of those places |
| `GET /api/stats` | **Requires a session.** Summarise only the signed-in user's journal |
| `GET /api/geocode?q=&lang=` | Public destination lookup (`q` 2–120 chars, optional `lang=en|fa`, default `en`) via OpenStreetMap Nominatim; results are cached per language |

Status codes: `400` invalid JSON, `401` missing/invalid session, `404` unknown place or route (including another user's place), `422` validation failure with field `details`, `502` when the geocoding upstream is unavailable.

### Place shape

```jsonc
{
  "id": "uuid",
  "name": "Kyoto",            // 1–80 chars, trimmed
  "country": "Japan",         // up to 80 chars, may be empty
  "category": "culture",      // city | culture | nature | food | fun | stay
  "status": "visited",        // dreaming | planned | visited
  "notes": "…",               // markdown-style blocks, up to 10,000 chars
  "lat": 35.0116,             // -90..90
  "lng": 135.7681,            // -180..180
  "rating": 5,                // 1–5 integer or null; must be null unless status is "visited"
  "createdAt": "2026-03-03T10:00:00.000Z",
  "updatedAt": "2026-03-03T10:00:00.000Z"
}
```

### Trip shape

```jsonc
{
  "id": "uuid",
  "name": "Spring in Japan",  // 1–80 chars, trimmed
  "notes": "…",               // up to 1,000 chars
  "startDate": "2026-03-24",  // YYYY-MM-DD or null
  "endDate": "2026-04-05",    // YYYY-MM-DD, on/after startDate, or null
  "placeIds": ["uuid", "…"],  // ordered stops (up to 50), unique, must belong to the user
  "cover": { "placeId": "uuid", "imageId": "gridfs-id" }, // or null; photo must be in an included place's gallery
  "createdAt": "2026-03-03T10:00:00.000Z",
  "updatedAt": "2026-03-03T10:00:00.000Z"
}
```

Deleting a place removes it from every chapter and clears covers that used it; deleting a cover photo clears the reference. The same Zod schemas in `packages/shared` drive API validation, the web forms, and the shared stats/route helpers, so the two sides cannot drift.

## How it works

1. `proxy.ts` makes the locale part of every URL. It redirects unprefixed paths to `/en/...` or `/fa/...`, remembers the active locale in the `atlas.locale` cookie, and stays out of the way of `/backend`, `/_next`, and static files. `app/[locale]/layout.tsx` is the root layout: it renders `<html lang dir>`, loads the fonts (Fraunces + Manrope for Latin, Vazirmatn for Persian), builds localized metadata, and wraps the app in `I18nProvider`.
2. `app/[locale]/page.tsx` renders `AuthGate`, which checks the Better Auth session through the same-origin `/backend` rewrite. Until the session is valid it only renders the localized sign-in screen (OAuth2 buttons plus email/password); after login it mounts `AtlasApp`, which then fetches the signed-in user's places. Below 1024px the map fills the viewport and `useSheetDrawer` turns the sidebar into a three-stop bottom sheet (peek / mid / expanded), writing its live height to `--atlas-sheet-height` so the sheet, map tools, attribution, and Leaflet fit padding stay in sync.
3. **Translations** are plain typed objects in `lib/i18n/dictionaries/` (`en.ts` is the source of truth; `fa.ts` must match its keys). Components read strings, plurals, numbers, dates, ratings, and coordinates from `useI18n()`, so a missing key or a placeholder mismatch is caught by the type checker or the i18n tests. Place names, countries, and notes are user content and stay exactly as entered. Layout mirroring uses logical Tailwind utilities (`ps`/`pe`, `ms`/`me`, `start`/`end`), with a few `[dir="rtl"]` rules in `globals.css` for Leaflet, which always stays LTR internally.
4. `AuthGate` loads enabled providers from `/api/auth/providers` and starts OAuth2 sign-in with `POST /api/auth/sign-in/social`, which redirects to the provider; the email/password form posts to Better Auth's `/sign-up/email` and `/sign-in/email` endpoints. Either flow ends with an HttpOnly session cookie; `AtlasApp` receives the authenticated account and owns filters, selection, pin-drop mode, modal state, and toasts.
5. Place API routes require a valid session. `MongoPlaceRepository.forUser(userId)` gives each request a store scoped to that user, and the Mongo queries include `userId` so guessing another place ID never grants access. The public geocoder returns destination suggestions only.
6. `MapView` is loaded dynamically with `ssr: false` because Leaflet needs `window`. Pins are `divIcon`s built from the category icons; clicking a pin or a sidebar card selects the place and flies the map to it. Selecting a chapter draws its ordered stops as a two-tone polyline and frames the route; the chapter panel lists the same stops as a numbered timeline with visited/distance totals.
7. **Themes** are CSS custom properties keyed by `data-theme` on `<html>`. `lib/themes.ts` is the registry (ids, labels, swatches, browser color); `app/globals.css` defines the palette and effect tokens (body background, map tint, stage, trip-cover gradient) for each theme. The server layout reads the `atlas.theme` cookie so the right theme is present before hydration, and the client `ThemeProvider` updates the cookie and `data-theme` when the switcher changes it.
8. Better Auth stores users, password hashes, linked OAuth accounts, and sessions in MongoDB. An existing account is linked when a trusted provider returns the same email. User place and trip documents are stored in the same database with a user ID and unique `(userId, id)` indexes. On the first account creation the legacy import marker is claimed atomically and that account receives the old JSON places; later accounts start empty. The legacy file is read-only and stays on disk. Photo and video binaries live in separate GridFS buckets (`placeImages` and `placeVideos`), with user and place ownership metadata checked on every list, read, and delete. Media responses support single byte-range requests so videos can seek.

## Testing

```bash
pnpm test
```

- `apps/api/tests/profile.test.ts` — profile name update, avatar upload/read/remove, validation, and user scoping tests.
- `apps/api/tests/api.test.ts` — tests covering session-required routes, user isolation, photo and video gallery upload/read/delete (including video range requests), place and chapter CRUD, chapter cover/place cleanup, validation, filtering, stats, persistence, geocoding, and error envelopes. Tests run against the Hono app in-process with an in-memory store.
- `apps/api/tests/geocode.test.ts` — 1 test checking that `accept-language` reaches Nominatim and that cache entries are kept separate per language.
- `apps/web/tests/` — 80 tests, including `pwa.test.ts` (Android Asset Links generation), `auth.test.ts` (email sign-up/sign-in, OAuth2 provider discovery and initiation, session and sign-out requests), `i18n.test.ts`, `themes.test.ts` (default/cookie theme resolution and registry metadata), `timeline.test.ts` (month grouping, chapter date fallback, locale labels, note excerpts), `format.test.ts` (including trip sorting, duration, and route distance helpers), `calendar.test.ts` (Gregorian/Jalali conversion round-trips), `notes.test.ts` (block parsing, serialization, and checklist toggles), `api.test.ts` (including photo/video multipart and trip requests), and `sheet.test.ts`.

Browser flows (email and OAuth2 sign in/out, private per-user journals, first-account legacy import, CRUD, filters, pin-drop mode, language switching, desktop/mobile LTR and RTL, and the mobile drawer's drag/tap/scroll behaviour) were verified manually in headless Chrome. Photo and video upload/list/read/delete and cross-user isolation were verified against MongoDB/GridFS, along with trip CRUD, cover cleanup, and per-user trip isolation. Email verification and password reset are not enabled because no email delivery service is configured.

## Notes and limits

- **Accounts** use Better Auth with email/password (hashed with scrypt, cost 12) plus optional Google, GitHub, or generic OAuth2/OIDC sign-in. The sign-in screen lists whichever OAuth2 providers are configured and always shows the email/password form. Register each OAuth2 callback URL (`{BETTER_AUTH_URL}/api/auth/callback/google`, `/github`, or `/{OAUTH2_PROVIDER_ID}`) with the provider. Existing accounts with a matching email are linked when signing in through a trusted provider. Use HTTPS and a strong `BETTER_AUTH_SECRET` in production.
- **Map tiles** come from OpenStreetMap’s standard tile servers, which are fine for development and light personal use. Point `TileLayer` in `MapView.tsx` at a commercial provider (Mapbox, MapTiler, Stadia, CARTO, …) before running real traffic.
- **PWA/TWA limits.** The service worker provides an offline fallback page rather than offline journal editing; creating places and loading media require a connection. TWA verification requires HTTPS, a publicly reachable `/.well-known/assetlinks.json`, and a matching signing fingerprint. Devices without a TWA-capable browser fall back to a Custom Tab.
- **Geocoding** uses the public Nominatim service through the API, with an in-memory cache of the 100 most recent searches per language. It requires outbound network access; when it is unavailable the app falls back to manual coordinates or dropping a pin. Review [Nominatim’s usage policy](https://operations.osmfoundation.org/policies/nominatim/) for anything beyond personal use.
- **Categories** are city, culture, nature (including beaches and mountains), food, fun (bowling, billiards, hangouts, and friends' homes), and stay (hotels, cabins, and camping). Places saved with the old beach/mountain categories are read as nature; the legacy JSON import file is never modified.
- **Languages** are English and Persian. The UI chrome is translated; seeded and user-entered place content (names, countries, notes) is shown as stored. Adding a language means adding a dictionary in `lib/i18n/dictionaries/`, a `LOCALE_META` entry, and (if it is RTL) checking the mirrored utilities.
- **Themes** are Atlas Classic (default) and Cozy Vintage. To add another theme, add its id and metadata to `lib/themes.ts`, add the `theme.<id>.label` and `theme.<id>.description` keys to both dictionaries, and add a `:root[data-theme="<id>"]` block in `app/globals.css` overriding the shared color/effect tokens. The switcher, cookie persistence, and theme picker update automatically.
- **MongoDB availability.** The API requires MongoDB to be running. Use a managed MongoDB service or configure backups before hosting anything important; the legacy JSON is preserved as an import source but is not kept in sync after migration.
