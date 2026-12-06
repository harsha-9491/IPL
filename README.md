# IPL Auction War Room

A broadcast-grade, offline-ready interactive IPL auction simulator built with Next.js (App Router), TypeScript (strict), Tailwind CSS, Framer Motion, Lucide React, and Zod. Designed to feel like a live sports television broadcast crossed with an esports draft arena, while isolating multiplayer networking behind a clean `RoomTransport` interface so PartyKit, Supabase Realtime, or WebSockets can plug in later without rewriting the UI.

## Quick Start

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser. Everything runs offline on first load with zero extra setup, zero login, zero external audio files, and zero scraped images.

## Scripts

- `npm run dev` — Start the Next.js development server.
- `npm run build` — Production Next.js build.
- `npm run typecheck` — Strict TypeScript verification (`tsc --noEmit`).
- `npm test` — Run Vitest unit & full-auction simulation tests.
- `npm run build:players` — Regenerate `/data/players.json`, `/data/players.sample.json`, and `/data/_review.csv` from open datasets and print the data-quality report. Pass `-- --fetch` to re-download open datasets into `data/raw/`.

## Architecture

```
src/
├── app/                # Next.js App Router pages (War Room `/` & Data Credits `/credits`)
├── audio/              # Zero-dependency AudioController (Web Speech API + Web Audio SFX)
├── engine/             # Pure deterministic rules engine, reducer, seeded RNG, AI bots, grader
├── lib/                # Zod schemas & static validated JSON loader
├── store/              # AuctionProvider context bridging RoomTransport & AudioController
├── transport/          # RoomTransport interface + LocalSimulationTransport
└── ui/                 # Broadcast stage, 3D Holo card, Gavel slam, Pitch XI, PNG poster export
scripts/
└── build-player-db.ts  # Reproducible multi-source ETL pipeline with provenance & Zod validation
data/
├── players.json        # Full validated dataset (586 players: 282 pool + 184 retained + 120 stars)
├── players.sample.json # 65-player verified offline fallback & unit-test dataset
└── _review.csv         # Unmatched or ambiguous entity-resolution candidates
```

## Auction Modes & Rules

- **Solo vs Smart AI:** Instant start against 9 personality-driven AI bots (`aggressive`, `value_hunter`, `balanced`, `star_chaser`).
- **Private Friends Room:** One-click creation with a 6-character code (`IPL-XXXX`), copyable invite URL, franchise claiming, host RTM/speed toggles, Pause/Resume, and Accelerated Round trigger.
- **Public Quick Join:** Live room browser with 30-second auto-start once 4+ humans join, plus **AI Co-Pilot** auto-takeover if a player disconnects or misses 2 consecutive turns.
- **Mode A (Real IPL 2027 Mini-Auction):** Starts from all 10 franchises' 184 real retained players and official remaining purses (₹8.75 Cr – ₹47.45 Cr, summing to ₹297.95 Cr) across 66 vacant slots.
- **Mode B (All-Stars Mega Auction):** Resets all 10 franchises to ₹130 Cr and empty rosters with the full marquee pool unlocked.
- **Keyboard Controls:** `Space` / `B` to raise paddle, `P` to pause/resume (host), `1–6` for quick reactions.

## Data Sources & Attribution

See [SOURCES.md](./SOURCES.md) and the in-app **Data Credits** page (`/credits`) for complete dataset URLs, versions, and open licences (Cricsheet ODC-By / CC BY 3.0, Kaggle/GitHub community IPL archives, TATA IPL 2027 official announcements, and Wikidata CC0).

## Deploying to Render

See [DEPLOY_RENDER.md](./DEPLOY_RENDER.md) and [render.yaml](./render.yaml) for one-click Render Node Web Service Blueprint setup and custom domain DNS instructions.
