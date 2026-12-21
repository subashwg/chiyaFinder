# ChiyaFinder

Find the closest chiya pasal and cafes in Nepal. The app asks where you are, lists published shops from the built-in Payload CMS nearest first on an OpenStreetMap Leaflet map, and hands you to your maps app for directions.

Next.js 16 (App Router) · TypeScript (strict) · Tailwind CSS 4 · TanStack Query · Zod 4 · Payload CMS 3 (PostgreSQL + Cloudflare R2) · Leaflet & OpenStreetMap

## Setup

1. **Install dependencies:**
   ```bash
   npm install
   ```
2. **Copy `.env.example` to `.env.local`** and configure:
   - `DATABASE_URI`: PostgreSQL connection string (e.g. Neon, Supabase Postgres, or local PostgreSQL).
   - `PAYLOAD_SECRET`: Random secret string (`openssl rand -hex 32`).
   - `R2_BUCKET`, `R2_ENDPOINT`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`: Cloudflare R2 S3-compatible bucket credentials for `Media` uploads (`disableLocalStorage: true` when configured; never rely on local disk in production).
   - `SHOP_TIMEZONE`: `Asia/Kathmandu` (default).
   - `NEXT_PUBLIC_TILE_URL`: `https://tile.openstreetmap.org/{z}/{x}/{y}.png` (swappable later).
   - `NEXT_PUBLIC_TOWN_NAME`, `NEXT_PUBLIC_TOWN_LAT`, `NEXT_PUBLIC_TOWN_LNG`, `NEXT_PUBLIC_TOWN_RADIUS_KM`.
3. **Start the app:**
   ```bash
   npm run dev
   ```
4. **Create the first admin user:** Visit `http://localhost:3000/admin`. The very first staff account created automatically gets the `admin` role. Public staff sign-up is disabled once an admin exists; only an admin can create `editor` accounts.

## Admin guide (for staff and editors)

> **Editorial rule:** Visit the shop or phone the owner, take your own photos, write your own description, and **never copy ratings, photos, reviews or hours from Google**.

### 1. Sign in
- Open `/admin` and sign in with your staff email and password.
- **Admins** can manage shops, areas, media, and staff accounts (including deleting records).
- **Editors** can create and edit shops, areas, and media, but cannot delete shops or open staff management.

### 2. Add areas first (once per neighbourhood)
- Open **Areas** in `/admin` and create entries like `Thamel`, `Patan`, `Lazimpat`.
- The public **Area** dropdown reads directly from this collection.

### 3. Add a tea shop or cafe
Open **Shops → Create New**:
- **Basics:** Enter `Name` (`Slug` auto-fills from name + area if left blank), choose `Type` (`Tea shop` or `Cafe`), pick an `Area`, optional `Price Level`, up to 8 short `Tags` (max 24 chars each), and a plain-text `Description` (max 600 chars).
- **Location:**
  - **Map picker:** Click anywhere on the map or drag the marker to set `Latitude` (`26`–`31`) and `Longitude` (`80`–`89`).
  - **Manual coordinates:** You can also type `Latitude` and `Longitude` directly into the number inputs (the map stays in sync and the form works fully by keyboard).
  - **Finding coordinates from Google Maps (optional):** If you have a full `google.com/maps/...` URL containing `@lat,lng` or `!3dLAT!4dLNG`, pasting it into `Google Maps Link` will prefill empty latitude/longitude fields on save (it never overwrites coordinates you typed, and short links like `maps.app.goo.gl` are never fetched).
  - **Duplicate guard:** If another shop with a matching name exists within 50 m, save is blocked until you review it and tick `Confirm Not Duplicate`.
- **Hours:** Set all 7 days (Monday–Sunday) in 24-hour `HH:mm` format (`Asia/Kathmandu`). Tick `Closed` for closed days, or `Closes next day` if the shop stays open past midnight.
- **Photos:** Upload up to 3 original photos (JPEG, PNG, or WebP, max 5 MB each) with descriptive `alt` text. Payload generates `160px`, `480px`, and `800px` sizes on Cloudflare R2.

### 4. Publish, edit, or close a shop
- **Save Draft** keeps the shop hidden from the public app, REST, and GraphQL APIs.
- **Publish changes** makes the shop live on `/` immediately and invalidates the 5-minute server cache.
- **Close a shop without deleting:** Open the shop, go to the **Status** tab, tick **Permanently Closed**, and click **Publish changes**. It disappears from the public app immediately while preserving its record and version history.

## Cleaning up old demo records

If an older database still contains seeded demo shops, inspect and remove them safely with [`scripts/cleanup-demo-data.ts`](file:///c:/Users/ebpearls/Desktop/chiya-finder/scripts/cleanup-demo-data.ts):

```bash
# 1. Always run a dry run first (prints DB name, total count, and matched records)
npx tsx scripts/cleanup-demo-data.ts

# 2. Take a PostgreSQL backup before deleting
pg_dump "$DATABASE_URI" > backup-before-cleanup.sql

# 3. Run the real cleanup
npx tsx scripts/cleanup-demo-data.ts --confirm
```

## Architecture & OSM compliance

- **Data layer:** [`src/lib/places-service.ts`](file:///c:/Users/ebpearls/Desktop/chiya-finder/src/lib/places-service.ts) queries Payload via the Local API (`overrideAccess: false`), enforcing `_status = "published"` and `permanentlyClosed != true`, caches results for ~5 minutes via [`TtlCache`](file:///c:/Users/ebpearls/Desktop/chiya-finder/src/lib/cache.ts), and clears/revalidates caches on shop or area changes.
- **Empty & unrated states:** When no published shops match, the public app shows `"No tea shops here yet"` centered on the configured town with no fake pins. When every shop has `ratingAverage: null`, the Rating filter and "Top rated" sort are hidden automatically.
- **OpenStreetMap policy:** [`LeafletMap.tsx`](file:///c:/Users/ebpearls/Desktop/chiya-finder/src/components/LeafletMap.tsx) renders `© OpenStreetMap contributors` in the bottom-right corner, caps zoom at `18`, disables tile prefetching/offline downloads, keeps the `Referer` header via `Referrer-Policy`, and falls back to [`SchematicMap.tsx`](file:///c:/Users/ebpearls/Desktop/chiya-finder/src/components/SchematicMap.tsx) if tiles fail. Neighbourhood filtering uses the CMS `Areas` dropdown—never Nominatim.

## Scripts & testing

| Command | What it does |
| --- | --- |
| `npm run dev` | Start Next.js + Payload CMS locally |
| `npm run build` / `npm start` | Production build and server |
| `npm run check` | Typecheck, ESLint, and Vitest unit tests (in-memory fixtures, no DB required) |
| `npm run test:e2e` | Playwright E2E suite against an isolated test PostgreSQL database (`chiya_e2e_test` via `PGliteSocketServer` by default, or `TEST_DATABASE_URI` guarded by `assertSafeTestDatabase`) |

## Admin theme

The Payload CMS admin panel matches the public ChiyaFinder design system via CSS variables and modular extension components:

- **Change colours, fonts, or radii:** Edit the `:root` and `html[data-theme="dark"]` `--cf-*` tokens at the top of [`src/styles/admin-theme.scss`](file:///c:/Users/ebpearls/Desktop/chiya-finder/src/styles/admin-theme.scss) (e.g. `--cf-ink`, `--cf-steam`, `--cf-chalk`, `--cf-ground`, `--cf-marigold`, `--cf-open`, `--cf-closed`). All Payload CSS variables (`--theme-bg`, `--theme-elevation-*`, `--font-body`, `--font-serif`) map directly to these tokens, so dark mode and collection views update automatically.
- **Add a sidebar navigation item:** Update [`src/components/admin/AdminNavClient.tsx`](file:///c:/Users/ebpearls/Desktop/chiya-finder/src/components/admin/AdminNavClient.tsx) (add an entry to the `Work`, `Community`, or `Team` groups and pass any server counts from [`src/components/admin/AdminNav.tsx`](file:///c:/Users/ebpearls/Desktop/chiya-finder/src/components/admin/AdminNav.tsx)).
- **Add a completeness check:** Add the rule to the 7-check array (and `stepDone` mapping) in [`src/lib/shopCompleteness.ts`](file:///c:/Users/ebpearls/Desktop/chiya-finder/src/lib/shopCompleteness.ts), plus unit tests in [`tests/unit/shop-completeness.test.ts`](file:///c:/Users/ebpearls/Desktop/chiya-finder/tests/unit/shop-completeness.test.ts). Because the Dashboard (`Needs your attention`), Shops list (`Ready for the app` plate), and Shop edit form (tab checkmarks and right sidebar checklist) all call `computeShopCompleteness`, updating that single file updates every surface.
- **Regenerate the Payload import map after adding new `#Component` paths:** Wait for dev mode or regenerate `src/app/(payload)/admin/importMap.js` with `payload`'s `generateImportMap(config, { force: true })`.
