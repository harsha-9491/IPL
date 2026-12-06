# Data Sources & Attribution (`SOURCES.md`)

This project builds its static player database (`/data/players.json`) at build time from open cricket datasets and official announcements via `/scripts/build-player-db.ts`. The Next.js runtime **never scrapes or fetches external sites**—it reads exclusively from the validated static JSON artifact.

> [!NOTE]
> All images and audio assets are synthesized locally in-browser (initials avatars, color-based franchise marks, Web Audio API SFX, and Web Speech API commentary). No scraped player portraits or franchise logos are used.

---

## 1. Cricsheet — Ball-by-Ball IPL Data & Player Register
- **Dataset:** Cricsheet IPL Match JSON Archive (`ipl_json`) & People Register (`people.csv`, `names.csv`)
- **Primary URL:** https://cricsheet.org/ (Mirrors used for automated build reproducibility: https://github.com/ritesh-ojha/IPL-DATASET & https://huggingface.co/datasets/jeyasuryaur/cricket-data-by-cricsheet)
- **Version / Coverage:** 1,243 IPL matches from **2008-04-18** through **2026-05-31**
- **Licence:** Open Data Commons Attribution License (**ODC-By v1.0**) / **CC BY 3.0** (mirror scripts under MIT)
- **Fields Computed:** Career matches, innings, runs, balls faced, strike rate, batting average, highest score, 50s/100s, 4s/6s, wickets, balls bowled, runs conceded, economy, bowling average, best bowling figures, and phase splits (Powerplay overs 1–6, Middle overs 7–15, Death overs 16–20).
- **Attribution:** *"Data sourced from Cricsheet (www.cricsheet.org)."*

---

## 2. Kaggle & Community IPL Datasets (Profiles, Cards & Auction History)
- **IPL Player Profiles & Cards Mirror:** `bhuvaneshprasad/ipl-dataset` (https://huggingface.co/datasets/bhuvaneshprasad/ipl-dataset) — `ipl_players_info.csv`, `ipl_batting_card.csv`, `ipl_bowling_card.csv`
  - **Version / Coverage:** Historical IPL matches & ESPNcricinfo player profiles
  - **Licence:** CC0 / Open Community Dataset (only structured metadata—DOB, batting/bowling style, batting position, and IDs—is ingested; scraped `image_url` columns are discarded)
- **Kaggle IPL Complete & Auction Datasets Referenced:**
  - *IPL 2007 to 2026 Complete Ball-by-Ball Dataset* — https://www.kaggle.com/datasets/rutvikpatel31/ipl-2007-to-2026-complete-ball-by-ball-dataset (**Apache 2.0**)
  - *IPL Auction Dataset 2026* — https://www.kaggle.com/datasets/atharvjoshi04/ipl-auction-dataset-2026 (**CC BY-NC-SA 4.0**)
  - *IPL Player Auction Dataset (2013–2022)* (`rixabhh/IPL-Auction-Analysis`) — https://github.com/rixabhh/IPL-Auction-Analysis (`Cleaned_IPL_Auction_Data.csv`, 970 auction records, **Open Attribution**)
  - *IPL 2024 Sold Player Data Analysis* (`abhi227070/IPL-2024-SOLD-PLAYER-DATA-ANALYSIS`) — https://github.com/abhi227070/IPL-2024-SOLD-PLAYER-DATA-ANALYSIS (**MIT**)

---

## 3. TATA IPL 2027 Auction Pool & Retained Squads
- **Source:** Official BCCI / IPL 2027 Auction Portal & Historical Auction Logs (2025, 2026, 2027)
- **URL:** https://www.iplt20.com/auction/2027
- **Version / Coverage:**
  - **282 shortlisted players** in the IPL 2027 Mini-Auction pool (Goa, December 16, 2026)
  - **184 retained players** (including 55 overseas) across all 10 franchises, leaving **66 open slots** (25 overseas)
  - **2025 & 2026 Sold Price Logs** (`182` + `77` records) used for historical valuation calibration
- **Licence / Usage:** Official public tournament release; attributed to BCCI / IPL (`iplt20.com`).
- **Purse Verification Note:** Mode A purses (`LSG 47.45, KKR 41.65, SRH 40.15, DC 39.50, MI 32.60, CSK 28.05, RR 27.05, PBKS 18.60, RCB 14.15, GT 8.75`, summing to **₹297.95 Cr**) are explicitly configured per the IPL 2027 auction briefing and marked `// verify against iplt20.com` in `src/engine/constants.ts`.

---

## 4. Wikidata (Open Knowledge Graph)
- **Source:** Wikidata SPARQL Query Service
- **URL:** https://query.wikidata.org/
- **Version / Coverage:** 927 cricketer entity bindings matched via ESPNcricinfo ID (`wdt:P2697`)
- **Licence:** **CC0 1.0 Universal (Public Domain Dedication)**
- **Fields Gap-Filled:** Date of birth (`P569`), country/sporting nationality (`P1532` / `P27`), handedness (`P552`), and Wikidata QID.

---

## 5. Optional Live APIs (Disabled by Default)
- **Supported Providers:** CricketData.org, Sportmonks Cricket API
- **Activation:** Only active during build ETL if `ENABLE_LIVE_CRICKET_API=true` and an API key env var (`CRICKETDATA_API_KEY` or `SPORTMONKS_API_TOKEN`) is supplied. Never required to build or run the application.
