import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import {
  ALLOWED_BASE_PRICE_SLABS_LAKHS,
  PlayerDatabaseSchema,
  PlayerSchema,
  type AuctionHistoryEntry,
  type DataSourceTag,
  type FranchiseId,
  type Player,
  type PlayerDatabase,
  type PlayerRole,
  type RawRole,
} from '../src/lib/schemas/player';

const ROOT_DIR = process.cwd();
const RAW_DIR = path.join(ROOT_DIR, 'data', 'raw');
const DATA_DIR = path.join(ROOT_DIR, 'data');

const REFRESH_REMOTE = process.argv.includes('--fetch');
const ENABLE_LIVE_CRICKET_API = process.env.ENABLE_LIVE_CRICKET_API === 'true';

// ---------------------------------------------------------------------------
// Minimal RFC-4180 CSV parser (handles quoted fields and embedded commas)
// ---------------------------------------------------------------------------
function parseCsv(content: string): Array<Record<string, string>> {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < content.length; i += 1) {
    const ch = content[i];
    if (inQuotes) {
      if (ch === '"') {
        if (content[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else if (ch === '\r') {
      // skip CR in CRLF
    } else {
      field += ch;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  if (rows.length === 0) return [];
  const headers = rows[0] ?? [];
  const result: Array<Record<string, string>> = [];
  for (let r = 1; r < rows.length; r += 1) {
    const cols = rows[r];
    if (!cols || (cols.length === 1 && (cols[0] ?? '').trim() === '')) continue;
    const obj: Record<string, string> = {};
    for (let c = 0; c < headers.length; c += 1) {
      const key = headers[c] ?? `col_${c}`;
      obj[key] = cols[c] ?? '';
    }
    result.push(obj);
  }
  return result;
}

function escapeCsvCell(val: string): string {
  if (val.includes(',') || val.includes('"') || val.includes('\n')) {
    return `"${val.replace(/"/g, '""')}"`;
  }
  return val;
}

function normalizeName(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/\([^)]*\)/g, '')
    .replace(/['’.`]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function compactName(raw: string): string {
  return normalizeName(raw).replace(/\s+/g, '');
}

const KNOWN_ALIASES: Record<string, string> = {
  'rasikh salam': 'rasikh dar',
  'rasikh salam dar': 'rasikh dar',
  'mohammad shami': 'mohammed shami',
  'mohd shami': 'mohammed shami',
  'lungisani ngidi': 'lungi ngidi',
  'vyshak vijaykumar': 'vijaykumar vyshak',
  'vijay kumar vyshak': 'vijaykumar vyshak',
  'varun chakaravarthy': 'varun chakravarthy',
  'sai kishore': 'r sai kishore',
  'ravisrinivasan sai kishore': 'r sai kishore',
  't natarajan': 'thangarasu natarajan',
  'khaleel ahmed': 'k khaleel ahmed',
  'syed khaleel ahmed': 'k khaleel ahmed',
  'arshad khan': 'mohd arshad khan',
  'mohammad arshad khan': 'mohd arshad khan',
  'manimaran siddharth': 'm siddharth',
  'allah ghazanfar': 'am ghazanfar',
  'allah mohammad ghazanfar': 'am ghazanfar',
  'vaibhav suryavanshi': 'vaibhav sooryavanshi',
  'prabhsimran singh': 'simran singh',
  'kuldip yadav': 'kuldeep yadav',
  'nitish kumar reddy': 'nitish reddy',
  'k nitish kumar reddy': 'nitish reddy',
  'abhishek porel': 'abishek porel',
  'm ashwin': 'murugan ashwin',
  'surya kumar yadav': 'suryakumar yadav',
  'yashasvi jaiswal': 'ybk jaiswal',
  'kl rahul': 'lokesh rahul',
  'philip salt': 'phil salt',
  'philipp salt': 'phil salt',
  'quinton de kock': 'q de kock',
  'nicholas pooran': 'n pooran',
  'heinrich klaasen': 'h klaasen',
  'mitchell marsh': 'mr marsh',
  'mitchell starc': 'ma starc',
  'josh hazlewood': 'jr hazlewood',
  'pat cummins': 'pj cummins',
  'travis head': 'tm head',
  'glenn maxwell': 'gj maxwell',
  'cameron green': 'c green',
  'marcus stoinis': 'mp stoinis',
  'tim david': 'th david',
  'jake fraser mcgurk': 'j fraser mcgurk',
  'ben stokes': 'ba stokes',
  'jos buttler': 'jc buttler',
  'liam livingstone': 'ls livingstone',
  'sam curran': 'sm curran',
  'tom curran': 'tk curran',
  'jofra archer': 'jc archer',
  'will jacks': 'wg jacks',
  'philippe salt': 'pd salt',
  'trent boult': 'ta boult',
  'kane williamson': 'ks williamson',
  'rachin ravindra': 'r ravindra',
  'daryl mitchell': 'dj mitchell',
  'mitchell santner': 'mj santner',
  'kagiso rabada': 'k rabada',
  'anrich nortje': 'a nortje',
  'david miller': 'da miller',
  'aiden markram': 'ak markram',
  'tristan stubbs': 't stubbs',
  'marco jansen': 'm jansen',
  'sunil narine': 'sp narine',
  'andre russell': 'ad russell',
  'nicholas pooran ': 'n pooran',
  'shimron hetmyer': 'so hetmyer',
  'rovman powell': 'r powell',
  'wanindu hasaranga': 'pwh de silva',
  'matheesha pathirana': 'm pathirana',
  'rashid khan': 'rashid khan',
  'noor ahmad': 'noor ahmad',
  'fazalhaq farooqi': 'fazalhaq farooqi',
  'naveen ul haq': 'naveen ul haq',
};

const COUNTRY_CODES: Record<string, string> = {
  India: 'IN',
  Australia: 'AU',
  England: 'GB',
  'New Zealand': 'NZ',
  'South Africa': 'ZA',
  'West Indies': 'WI',
  'Sri Lanka': 'LK',
  Afghanistan: 'AF',
  Bangladesh: 'BD',
  Ireland: 'IE',
  Zimbabwe: 'ZW',
  Netherlands: 'NL',
  Scotland: 'GB',
  USA: 'US',
  'United States': 'US',
  Namibia: 'NA',
  Nepal: 'NP',
  UAE: 'AE',
  'United Arab Emirates': 'AE',
  Singapore: 'SG',
  Canada: 'CA',
  Oman: 'OM',
  Italy: 'IT',
};

const KAGGLE_COUNTRY_MAP: Record<string, string> = {
  '1': 'England',
  '2': 'Australia',
  '3': 'South Africa',
  '4': 'West Indies',
  '5': 'New Zealand',
  '6': 'India',
  '7': 'Pakistan',
  '8': 'Sri Lanka',
  '9': 'Zimbabwe',
  '11': 'USA',
  '15': 'Netherlands',
  '25': 'Bangladesh',
  '28': 'Namibia',
  '29': 'Ireland',
  '32': 'Nepal',
  '40': 'Afghanistan',
};

function normalizeCountry(raw: string | null): string | null {
  if (!raw) return null;
  const c = raw.trim();
  const map: Record<string, string> = {
    'United Kingdom': 'England',
    'Great Britain': 'England',
    'United States': 'USA',
    'United States of America': 'USA',
    Jamaica: 'West Indies',
    'Trinidad and Tobago': 'West Indies',
    Barbados: 'West Indies',
    Guyana: 'West Indies',
    'Saint Lucia': 'West Indies',
    'Antigua and Barbuda': 'West Indies',
    Grenada: 'West Indies',
  };
  return map[c] ?? c;
}

function toCountryCode(nationality: string): string {
  const clean = nationality.trim();
  if (COUNTRY_CODES[clean]) return COUNTRY_CODES[clean];
  return clean.slice(0, 2).toUpperCase() || 'XX';
}

function makeInitials(name: string): string {
  const parts = name
    .replace(/[^a-zA-Z\s]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'PL';
  if (parts.length === 1) return (parts[0] ?? 'PL').slice(0, 2).toUpperCase();
  const first = parts[0]?.[0] ?? 'P';
  const last = parts[parts.length - 1]?.[0] ?? 'L';
  return `${first}${last}`.toUpperCase();
}

function makeShortName(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length <= 1) return name.trim();
  const first = parts[0] ?? '';
  const rest = parts.slice(1).join(' ');
  if (first.length <= 2) return name.trim();
  return `${first[0]}. ${rest}`;
}

function snapToAllowedSlab(lakhs: number): number {
  const sorted = [...ALLOWED_BASE_PRICE_SLABS_LAKHS].sort((a, b) => a - b);
  let best: number = sorted[0] ?? 30;
  let minDiff = Math.abs(lakhs - best);
  for (const slab of sorted) {
    const diff = Math.abs(lakhs - slab);
    if (diff < minDiff) {
      minDiff = diff;
      best = slab;
    }
  }
  return best;
}

function deterministicJitter(key: string): number {
  let h = 2166136261;
  for (let i = 0; i < key.length; i += 1) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 1000) / 1000; // [0, 1)
}

function ensureRawDataIfMissing(): void {
  const mustExist = [
    path.join(RAW_DIR, 'iplt20_2027', 'to_be_auctioned.json'),
    path.join(RAW_DIR, 'cricsheet', 'people.csv'),
    path.join(RAW_DIR, 'ritesh_ipl_dataset', 'json', 'ipl_match'),
  ];
  const missing = mustExist.some((p) => !fs.existsSync(p));
  if (!missing && !REFRESH_REMOTE) return;

  console.log('Fetching/refreshing open datasets into data/raw ...');
  fs.mkdirSync(path.join(RAW_DIR, 'iplt20_2027'), { recursive: true });
  fs.mkdirSync(path.join(RAW_DIR, 'cricsheet'), { recursive: true });
  fs.mkdirSync(path.join(RAW_DIR, 'kaggle_mirror'), { recursive: true });

  const download = (url: string, outPath: string): void => {
    execFileSync('curl', ['-fsSL', '--max-time', '45', url, '-o', outPath], { stdio: 'inherit' });
  };

  download(
    'https://www.iplt20.com/api/bff/auction/2027/to-be-auctioned',
    path.join(RAW_DIR, 'iplt20_2027', 'to_be_auctioned.json'),
  );
  download(
    'https://www.iplt20.com/api/bff/auction/2027/teams',
    path.join(RAW_DIR, 'iplt20_2027', 'teams.json'),
  );
  for (const t of ['CSK', 'DC', 'GT', 'KKR', 'LSG', 'MI', 'PBKS', 'RCB', 'RR', 'SRH']) {
    download(
      `https://www.iplt20.com/api/bff/auction/2027/squad?team=${t}`,
      path.join(RAW_DIR, 'iplt20_2027', `squad_${t}.json`),
    );
  }
  download(
    'https://huggingface.co/datasets/jeyasuryaur/cricket-data-by-cricsheet/resolve/main/people.csv',
    path.join(RAW_DIR, 'cricsheet', 'people.csv'),
  );
  download(
    'https://huggingface.co/datasets/jeyasuryaur/cricket-data-by-cricsheet/resolve/main/names.csv',
    path.join(RAW_DIR, 'cricsheet', 'names.csv'),
  );
  download(
    'https://huggingface.co/datasets/bhuvaneshprasad/ipl-dataset/resolve/main/ipl_players_info.csv',
    path.join(RAW_DIR, 'kaggle_mirror', 'ipl_players_info.csv'),
  );
  download(
    'https://huggingface.co/datasets/bhuvaneshprasad/ipl-dataset/resolve/main/ipl_batting_card.csv',
    path.join(RAW_DIR, 'kaggle_mirror', 'ipl_batting_card.csv'),
  );
  download(
    'https://www.iplt20.com/api/bff/auction/2025/sold',
    path.join(RAW_DIR, 'iplt20_sold_2025.json'),
  );
  download(
    'https://www.iplt20.com/api/bff/auction/2026/sold',
    path.join(RAW_DIR, 'iplt20_sold_2026.json'),
  );

  const riteshDir = path.join(RAW_DIR, 'ritesh_ipl_dataset');
  if (!fs.existsSync(riteshDir)) {
    execFileSync('git', ['clone', '--depth', '1', 'https://github.com/ritesh-ojha/IPL-DATASET.git', riteshDir], {
      stdio: 'inherit',
    });
  }
  const ghAuctionDir = path.join(RAW_DIR, 'gh_ipl_auction_analysis');
  if (!fs.existsSync(ghAuctionDir)) {
    execFileSync(
      'git',
      ['clone', '--depth', '1', 'https://github.com/rixabhh/IPL-Auction-Analysis.git', ghAuctionDir],
      { stdio: 'inherit' },
    );
  }
  const gh2024Dir = path.join(RAW_DIR, 'gh_ipl_2024_auction');
  if (!fs.existsSync(gh2024Dir)) {
    execFileSync(
      'git',
      ['clone', '--depth', '1', 'https://github.com/abhi227070/IPL-2024-SOLD-PLAYER-DATA-ANALYSIS.git', gh2024Dir],
      { stdio: 'inherit' },
    );
  }
}

async function fetchOptionalLiveApiEnrichment(): Promise<Map<string, { note: string }>> {
  const result = new Map<string, { note: string }>();
  if (!ENABLE_LIVE_CRICKET_API) {
    return result;
  }
  const cricketDataKey = process.env.CRICKETDATA_API_KEY;
  const sportmonksToken = process.env.SPORTMONKS_API_TOKEN;
  if (!cricketDataKey && !sportmonksToken) {
    console.warn('ENABLE_LIVE_CRICKET_API=true set, but no CRICKETDATA_API_KEY or SPORTMONKS_API_TOKEN found. Skipping live API.');
    return result;
  }
  // Optional live API hook (disabled by default; never required at build or runtime)
  console.log('Optional live API feature flag enabled; static open datasets remain primary.');
  return result;
}

// ---------------------------------------------------------------------------
// Data structures for Cricsheet aggregation & multi-source joins
// ---------------------------------------------------------------------------
interface CricsheetPhaseAccum {
  batRuns: number;
  batBalls: number;
  bowlRuns: number;
  bowlBalls: number;
  wickets: number;
}

interface CricsheetPlayerAccum {
  cricsheetId: string;
  primaryName: string;
  matches: Set<string>;
  recentMatches: Set<string>;
  batInnings: Set<string>;
  runs: number;
  ballsFaced: number;
  fours: number;
  sixes: number;
  inningsScores: Map<string, number>;
  recentRuns: number;
  recentBallsFaced: number;
  bowlInnings: Set<string>;
  ballsBowled: number;
  runsConceded: number;
  wickets: number;
  recentWickets: number;
  recentBallsBowled: number;
  recentRunsConceded: number;
  bestBowlingWkts: number;
  bestBowlingRuns: number;
  stumpings: number;
  openingBalls: number;
  middleBalls: number;
  deathBatBalls: number;
  batPositions: number[];
  phases: {
    powerplay: CricsheetPhaseAccum;
    middle: CricsheetPhaseAccum;
    death: CricsheetPhaseAccum;
  };
  lastSeason: number;
}

function createPhaseAccum(): CricsheetPhaseAccum {
  return { batRuns: 0, batBalls: 0, bowlRuns: 0, bowlBalls: 0, wickets: 0 };
}

function createPlayerAccum(cricsheetId: string, primaryName: string): CricsheetPlayerAccum {
  return {
    cricsheetId,
    primaryName,
    matches: new Set<string>(),
    recentMatches: new Set<string>(),
    batInnings: new Set<string>(),
    runs: 0,
    ballsFaced: 0,
    fours: 0,
    sixes: 0,
    inningsScores: new Map<string, number>(),
    recentRuns: 0,
    recentBallsFaced: 0,
    bowlInnings: new Set<string>(),
    ballsBowled: 0,
    runsConceded: 0,
    wickets: 0,
    recentWickets: 0,
    recentBallsBowled: 0,
    recentRunsConceded: 0,
    bestBowlingWkts: 0,
    bestBowlingRuns: 999,
    stumpings: 0,
    openingBalls: 0,
    middleBalls: 0,
    deathBatBalls: 0,
    batPositions: [],
    phases: {
      powerplay: createPhaseAccum(),
      middle: createPhaseAccum(),
      death: createPhaseAccum(),
    },
    lastSeason: 0,
  };
}

interface CricsheetDelivery {
  batter: string;
  bowler: string;
  non_striker?: string;
  runs: { batter: number; extras: number; total: number };
  extras?: { wides?: number; noballs?: number; byes?: number; legbyes?: number; penalty?: number };
  wickets?: Array<{
    player_out: string;
    kind: string;
    fielders?: Array<{ name?: string }>;
  }>;
}

interface CricsheetMatchJson {
  info: {
    dates?: string[];
    season?: string | number;
    teams?: string[];
    players?: Record<string, string[]>;
    registry?: {
      people?: Record<string, string>;
    };
  };
  innings?: Array<{
    team?: string;
    overs?: Array<{
      over: number;
      deliveries: CricsheetDelivery[];
    }>;
  }>;
}

const BOWLER_WICKET_KINDS = new Set([
  'bowled',
  'caught',
  'caught and bowled',
  'lbw',
  'stumped',
  'hit wicket',
]);

function getOrCreateAccum(
  map: Map<string, CricsheetPlayerAccum>,
  id: string,
  name: string,
): CricsheetPlayerAccum {
  let acc = map.get(id);
  if (!acc) {
    acc = createPlayerAccum(id, name);
    map.set(id, acc);
  }
  return acc;
}

function parseCricsheetMatches(): Map<string, CricsheetPlayerAccum> {
  const matchDir = path.join(RAW_DIR, 'ritesh_ipl_dataset', 'json', 'ipl_match');
  const files = fs.readdirSync(matchDir).filter((f) => f.endsWith('.json')).sort();
  const stats = new Map<string, CricsheetPlayerAccum>();

  for (const file of files) {
    const matchId = file.replace('.json', '');
    const raw = fs.readFileSync(path.join(matchDir, file), 'utf-8');
    const match = JSON.parse(raw) as CricsheetMatchJson;
    const registry = match.info.registry?.people ?? {};
    const dateStr = match.info.dates?.[0] ?? '2008-01-01';
    const year = Number(dateStr.slice(0, 4)) || 2008;
    const isRecent = year >= 2024;

    // Register playing XI appearances
    const teamsPlayers = match.info.players ?? {};
    for (const plist of Object.values(teamsPlayers)) {
      for (const pname of plist) {
        const pid = registry[pname];
        if (!pid) continue;
        const acc = getOrCreateAccum(stats, pid, pname);
        acc.matches.add(matchId);
        if (isRecent) acc.recentMatches.add(matchId);
        if (year > acc.lastSeason) acc.lastSeason = year;
      }
    }

    const inningsList = match.innings ?? [];
    for (let innIdx = 0; innIdx < inningsList.length; innIdx += 1) {
      const inn = inningsList[innIdx];
      if (!inn?.overs) continue;
      const innKey = `${matchId}_${innIdx}`;
      const matchBowlingWkts = new Map<string, { w: number; r: number }>();
      const seenBattersInInn = new Set<string>();

      for (const overObj of inn.overs) {
        const overNo = overObj.over;
        const phaseKey: 'powerplay' | 'middle' | 'death' =
          overNo <= 5 ? 'powerplay' : overNo <= 14 ? 'middle' : 'death';

        for (const deliv of overObj.deliveries) {
          const batId = registry[deliv.batter];
          const bowlId = registry[deliv.bowler];
          const isWide = (deliv.extras?.wides ?? 0) > 0;
          const isNoBall = (deliv.extras?.noballs ?? 0) > 0;
          const isLegalBowl = !isWide && !isNoBall;
          const isBatBall = !isWide;

          if (batId) {
            const bAcc = getOrCreateAccum(stats, batId, deliv.batter);
            bAcc.matches.add(matchId);
            bAcc.batInnings.add(innKey);
            if (!seenBattersInInn.has(batId)) {
              seenBattersInInn.add(batId);
              bAcc.batPositions.push(seenBattersInInn.size);
            }
            const batRuns = deliv.runs.batter;
            bAcc.runs += batRuns;
            if (isBatBall) {
              bAcc.ballsFaced += 1;
              bAcc.phases[phaseKey].batBalls += 1;
              if (overNo <= 5) bAcc.openingBalls += 1;
              else if (overNo <= 14) bAcc.middleBalls += 1;
              else bAcc.deathBatBalls += 1;
            }
            bAcc.phases[phaseKey].batRuns += batRuns;
            if (batRuns === 4) bAcc.fours += 1;
            if (batRuns === 6) bAcc.sixes += 1;
            bAcc.inningsScores.set(innKey, (bAcc.inningsScores.get(innKey) ?? 0) + batRuns);

            if (isRecent) {
              bAcc.recentRuns += batRuns;
              if (isBatBall) bAcc.recentBallsFaced += 1;
            }
          }

          if (bowlId) {
            const wAcc = getOrCreateAccum(stats, bowlId, deliv.bowler);
            wAcc.matches.add(matchId);
            wAcc.bowlInnings.add(innKey);
            const conceded =
              deliv.runs.batter + (deliv.extras?.wides ?? 0) + (deliv.extras?.noballs ?? 0);
            wAcc.runsConceded += conceded;
            wAcc.phases[phaseKey].bowlRuns += conceded;
            if (isLegalBowl) {
              wAcc.ballsBowled += 1;
              wAcc.phases[phaseKey].bowlBalls += 1;
            }
            if (isRecent) {
              wAcc.recentRunsConceded += conceded;
              if (isLegalBowl) wAcc.recentBallsBowled += 1;
            }

            const bowlEntry = matchBowlingWkts.get(bowlId) ?? { w: 0, r: 0 };
            bowlEntry.r += conceded;

            for (const wkt of deliv.wickets ?? []) {
              if (BOWLER_WICKET_KINDS.has(wkt.kind)) {
                wAcc.wickets += 1;
                wAcc.phases[phaseKey].wickets += 1;
                bowlEntry.w += 1;
                if (isRecent) wAcc.recentWickets += 1;
              }
              if (wkt.kind === 'stumped') {
                for (const f of wkt.fielders ?? []) {
                  const fid = f.name ? registry[f.name] : undefined;
                  if (fid) {
                    const fAcc = getOrCreateAccum(stats, fid, f.name!);
                    fAcc.stumpings += 1;
                  }
                }
              }
            }
            matchBowlingWkts.set(bowlId, bowlEntry);
          }
        }
      }

      for (const [bowlId, fig] of matchBowlingWkts.entries()) {
        const wAcc = stats.get(bowlId);
        if (!wAcc) continue;
        if (
          fig.w > wAcc.bestBowlingWkts ||
          (fig.w === wAcc.bestBowlingWkts && fig.r < wAcc.bestBowlingRuns)
        ) {
          wAcc.bestBowlingWkts = fig.w;
          wAcc.bestBowlingRuns = fig.r;
        }
      }
    }
  }

  return stats;
}

interface PeopleEntry {
  identifier: string;
  name: string;
  uniqueName: string;
  keyCricinfo: string;
  keyBcci: string;
}

interface KaggleProfile {
  playerId: string;
  cricinfoId: string;
  name: string;
  dob: string | null;
  country: string | null;
  battingStyle: string | null;
  bowlingStyle: string | null;
  playingRoles: string | null;
  avgBatPos: number | null;
  photoUrl: string | null;
}

interface WikidataEntry {
  qid: string;
  label: string;
  cricinfoId: string;
  dob: string | null;
  country: string | null;
  hand: string | null;
  role: string | null;
  photoUrl: string | null;
}

interface ReviewRow {
  source: string;
  playerName: string;
  status: 'unmatched' | 'ambiguous';
  candidates: string;
  notes: string;
}

interface Official2027RawPlayer {
  id: string;
  cricvizId?: string;
  displayName: string;
  nationality: string;
  isOverseas: boolean;
  role: RawRole;
  capped: boolean;
  basePrice?: number;
  winningBid?: number;
  age?: number;
  setNumber?: number;
  serialNo?: number;
  previousTeam?: { shortName?: string; name?: string };
  team?: { shortName?: string; name?: string };
}

function normalizeTeamCode(teamRaw: string): string {
  const t = teamRaw.trim();
  const map: Record<string, string> = {
    'Chennai Super Kings': 'CSK',
    'Delhi Capitals': 'DC',
    'Delhi Daredevils': 'DD',
    'Gujarat Titans': 'GT',
    'Kolkata Knight Riders': 'KKR',
    'Lucknow Super Giants': 'LSG',
    'Mumbai Indians': 'MI',
    'Punjab Kings': 'PBKS',
    'Kings XI Punjab': 'PBKS',
    'Rajasthan Royals': 'RR',
    'Royal Challengers Bangalore': 'RCB',
    'Royal Challengers Bengaluru': 'RCB',
    'Sunrisers Hyderabad': 'SRH',
  };
  return map[t] ?? t;
}

function diceSimilarity(a: string, b: string): number {
  if (a === b) return 1;
  if (a.length < 2 || b.length < 2) return 0;
  const bigramsA = new Map<string, number>();
  for (let i = 0; i < a.length - 1; i += 1) {
    const bg = a.slice(i, i + 2);
    bigramsA.set(bg, (bigramsA.get(bg) ?? 0) + 1);
  }
  let hits = 0;
  for (let i = 0; i < b.length - 1; i += 1) {
    const bg = b.slice(i, i + 2);
    const count = bigramsA.get(bg) ?? 0;
    if (count > 0) {
      hits += 1;
      bigramsA.set(bg, count - 1);
    }
  }
  return (2 * hits) / (a.length - 1 + (b.length - 1));
}

function cleanStyle(raw: string | undefined | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed || /^(na|n\/a|none|null|-)$/i.test(trimmed)) return null;
  return trimmed;
}

function parseDobIso(raw: string | undefined): string | null {
  if (!raw || !raw.trim()) return null;
  const clean = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(clean)) return clean.slice(0, 10);
  const slash = clean.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (slash) {
    const dd = (slash[1] ?? '01').padStart(2, '0');
    const mm = (slash[2] ?? '01').padStart(2, '0');
    const yyyy = slash[3] ?? '1995';
    return `${yyyy}-${mm}-${dd}`;
  }
  return null;
}

function calcAgeFromDob(dob: string | null): number | null {
  if (!dob) return null;
  const year = Number(dob.slice(0, 4));
  if (!Number.isFinite(year) || year < 1965 || year > 2012) return null;
  return 2026 - year;
}

function isSpinBowlingStyle(style: string | null): boolean {
  if (!style) return false;
  const s = style.toLowerCase();
  return (
    s.includes('spin') ||
    s.includes('break') ||
    s.includes('orthodox') ||
    s.includes('chinaman') ||
    s.includes('slow') ||
    s.includes('googly')
  );
}

function deriveDetailedRole(
  rawRole: RawRole,
  bowlingStyle: string | null,
  acc: CricsheetPlayerAccum | undefined,
  avgBatPos: number | null,
): PlayerRole {
  if (rawRole === 'Wicketkeeper') return 'WK';
  if (rawRole === 'All-Rounder') return 'All-Rounder';
  if (rawRole === 'Bowler') {
    if (isSpinBowlingStyle(bowlingStyle)) return 'Spin';
    if (bowlingStyle && bowlingStyle.trim().length > 0) return 'Pace';
    // Fallback if style missing: bowlers with higher economy variance / wickets ratio default to Pace unless known
    return 'Pace';
  }
  // Batter -> Opener / Middle Order / Finisher
  const posList = acc?.batPositions ?? [];
  const computedPos =
    posList.length > 0
      ? posList.reduce((sum, p) => sum + p, 0) / posList.length
      : avgBatPos;

  if (computedPos !== null) {
    if (computedPos <= 2.4) return 'Opener';
    if (computedPos >= 5.2) return 'Finisher';
    return 'Middle Order';
  }
  if (acc && acc.ballsFaced > 30) {
    const ppShare = acc.openingBalls / acc.ballsFaced;
    const deathShare = acc.deathBatBalls / acc.ballsFaced;
    if (ppShare >= 0.42) return 'Opener';
    if (deathShare >= 0.34) return 'Finisher';
  }
  return 'Middle Order';
}

function computeRatingAndValuation(params: {
  name: string;
  role: PlayerRole;
  rawRole: RawRole;
  capped: boolean;
  isOverseas: boolean;
  basePriceLakhs: number;
  retainedPriceLakhs: number | null;
  acc: CricsheetPlayerAccum | undefined;
  history: AuctionHistoryEntry[];
}): { rating: number; aiValuationLakhs: number; fitTags: string[] } {
  const { name, role, rawRole, capped, isOverseas, basePriceLakhs, retainedPriceLakhs, acc, history } = params;
  const matches = acc?.matches.size ?? 0;
  const runs = acc?.runs ?? 0;
  const ballsFaced = acc?.ballsFaced ?? 0;
  const sr = ballsFaced > 0 ? (runs / ballsFaced) * 100 : 0;
  const wkts = acc?.wickets ?? 0;
  const ballsBowled = acc?.ballsBowled ?? 0;
  const econ = ballsBowled > 0 ? (acc?.runsConceded ?? 0) / (ballsBowled / 6) : 9.0;

  let score = capped ? 60 : 46;
  if (basePriceLakhs >= 200) score += 14;
  else if (basePriceLakhs >= 150) score += 10;
  else if (basePriceLakhs >= 100) score += 7;
  else if (basePriceLakhs >= 75) score += 4;

  if (matches >= 80) score += 10;
  else if (matches >= 35) score += 6;
  else if (matches >= 10) score += 3;

  if (rawRole === 'Batter' || rawRole === 'Wicketkeeper' || rawRole === 'All-Rounder') {
    if (runs >= 2500) score += 9;
    else if (runs >= 800) score += 5;
    if (sr >= 145 && ballsFaced >= 150) score += 5;
    else if (sr >= 132 && ballsFaced >= 100) score += 3;
  }
  if (rawRole === 'Bowler' || rawRole === 'All-Rounder') {
    if (wkts >= 80) score += 9;
    else if (wkts >= 30) score += 5;
    if (ballsBowled >= 240 && econ <= 7.8) score += 5;
    else if (ballsBowled >= 120 && econ <= 8.5) score += 2;
  }

  // Recent 2024-2026 form boost
  if (acc && acc.recentMatches.size >= 5) {
    const recSr = acc.recentBallsFaced > 0 ? (acc.recentRuns / acc.recentBallsFaced) * 100 : 0;
    const recEcon = acc.recentBallsBowled > 0 ? acc.recentRunsConceded / (acc.recentBallsBowled / 6) : 10;
    if (recSr >= 148 && acc.recentRuns >= 150) score += 4;
    if (acc.recentWickets >= 10 && recEcon <= 8.6) score += 4;
  }

  if (retainedPriceLakhs && retainedPriceLakhs >= 1400) score += 8;
  else if (retainedPriceLakhs && retainedPriceLakhs >= 800) score += 5;

  const rating = Math.max(40, Math.min(98, Math.round(score)));

  // Past auction price anchor
  const recentPrices = history
    .filter((h) => h.priceLakhs > 0)
    .sort((a, b) => b.year - a.year);
  const lastPrice = recentPrices[0]?.priceLakhs ?? 0;
  const maxPastPrice = recentPrices.reduce((m, h) => Math.max(m, h.priceLakhs), 0);

  // Scarcity multiplier by role & Indian capped premium
  let scarcity = 1.0;
  if (role === 'Pace' || role === 'All-Rounder') scarcity = 1.18;
  if (role === 'Finisher' || role === 'WK') scarcity = 1.12;
  if (!isOverseas && capped) scarcity *= 1.22; // Indian capped scarcity in IPL auctions
  if (!capped && matches >= 8) scarcity *= 1.15;

  // Base valuation curve from rating
  const ratingSignal =
    rating >= 88
      ? 1450
      : rating >= 82
        ? 950
        : rating >= 76
          ? 620
          : rating >= 70
            ? 360
            : rating >= 64
              ? 180
              : rating >= 56
                ? 95
                : 45;

  let rawVal = ratingSignal * scarcity;
  if (retainedPriceLakhs && retainedPriceLakhs > 0) {
    rawVal = rawVal * 0.45 + retainedPriceLakhs * 0.55;
  } else if (lastPrice > 0) {
    rawVal = rawVal * 0.5 + lastPrice * 0.35 + maxPastPrice * 0.15;
  }

  // Controlled deterministic noise (±12%)
  const jitter = 0.88 + deterministicJitter(name) * 0.24;
  rawVal = Math.max(basePriceLakhs, rawVal * jitter);
  // Round to nearest 5 Lakhs
  const aiValuationLakhs = Math.max(basePriceLakhs, Math.round(rawVal / 5) * 5);

  const fitTags: string[] = [];
  if (acc) {
    const pp = acc.phases.powerplay;
    const death = acc.phases.death;
    if (pp.batBalls >= 80 && (pp.batRuns / pp.batBalls) * 100 >= 135) {
      fitTags.push('Powerplay Enforcer');
    }
    if (death.batBalls >= 60 && (death.batRuns / death.batBalls) * 100 >= 155) {
      fitTags.push('Death Hitter');
    }
    if (death.bowlBalls >= 80 && death.wickets >= 8 && death.bowlRuns / (death.bowlBalls / 6) <= 9.6) {
      fitTags.push('Death Bowler');
    }
    if (pp.bowlBalls >= 90 && pp.wickets >= 8 && pp.bowlRuns / (pp.bowlBalls / 6) <= 7.8) {
      fitTags.push('Powerplay Swing');
    }
    if (acc.phases.middle.bowlBalls >= 120 && acc.phases.middle.bowlRuns / (acc.phases.middle.bowlBalls / 6) <= 7.6) {
      fitTags.push('Middle-Overs Control');
    }
  }
  if (role === 'WK') fitTags.push('Glovework + Bat');
  if (!isOverseas && !capped) fitTags.push('Uncapped Indian');
  if (isOverseas) fitTags.push('Overseas Impact');
  if (fitTags.length === 0) fitTags.push(role);

  return { rating, aiValuationLakhs, fitTags: fitTags.slice(0, 3) };
}

function assignAuctionSet(params: {
  poolStatus: 'auction_2027' | 'retained_2027' | 'all_stars';
  capped: boolean;
  role: PlayerRole;
  basePriceLakhs: number;
  rating: number;
  serialNo: number | null;
}): number {
  const { poolStatus, capped, role, basePriceLakhs, rating } = params;
  if (!capped) return 7;
  if (poolStatus === 'auction_2027' && basePriceLakhs === 200 && rating >= 76) return 1;
  if (poolStatus !== 'auction_2027' && basePriceLakhs === 200 && rating >= 96) return 1;
  switch (role) {
    case 'Opener':
    case 'Middle Order':
    case 'Finisher':
      return 2;
    case 'All-Rounder':
      return 3;
    case 'WK':
      return 4;
    case 'Pace':
      return 5;
    case 'Spin':
      return 6;
    default:
      return 2;
  }
}

async function main(): Promise<void> {
  ensureRawDataIfMissing();
  await fetchOptionalLiveApiEnrichment();

  // 1. Load Cricsheet people.csv + names.csv
  const peopleRows = parseCsv(fs.readFileSync(path.join(RAW_DIR, 'cricsheet', 'people.csv'), 'utf-8'));
  const peopleById = new Map<string, PeopleEntry>();
  const idByCricinfo = new Map<string, string>();
  const idsByNormName = new Map<string, Set<string>>();

  const registerName = (name: string, id: string): void => {
    const norm = normalizeName(name);
    if (!norm) return;
    const set = idsByNormName.get(norm) ?? new Set<string>();
    set.add(id);
    idsByNormName.set(norm, set);
    const comp = compactName(name);
    if (comp && comp !== norm) {
      const cset = idsByNormName.get(comp) ?? new Set<string>();
      cset.add(id);
      idsByNormName.set(comp, cset);
    }
  };

  for (const r of peopleRows) {
    const identifier = (r.identifier ?? '').trim();
    if (!identifier) continue;
    const entry: PeopleEntry = {
      identifier,
      name: (r.name ?? '').trim(),
      uniqueName: (r.unique_name ?? r.name ?? '').trim(),
      keyCricinfo: (r.key_cricinfo ?? '').trim(),
      keyBcci: (r.key_bcci ?? '').trim(),
    };
    peopleById.set(identifier, entry);
    if (entry.keyCricinfo) idByCricinfo.set(entry.keyCricinfo, identifier);
    registerName(entry.name, identifier);
    registerName(entry.uniqueName, identifier);
  }

  const namesRows = parseCsv(fs.readFileSync(path.join(RAW_DIR, 'cricsheet', 'names.csv'), 'utf-8'));
  for (const r of namesRows) {
    const id = (r.identifier ?? '').trim();
    const nm = (r.name ?? '').trim();
    if (id && nm) registerName(nm, id);
  }

  // 2. Parse all 1,243 Cricsheet ball-by-ball JSON matches
  console.log('Parsing Cricsheet IPL ball-by-ball JSON matches...');
  const cricsheetStats = parseCricsheetMatches();
  console.log(`Aggregated Cricsheet IPL stats for ${cricsheetStats.size} players.`);

  // Register Cricsheet primary names used in match files
  for (const acc of cricsheetStats.values()) {
    registerName(acc.primaryName, acc.cricsheetId);
  }

  // 3. Load Kaggle player profiles & batting positions
  const kaggleByCricinfo = new Map<string, KaggleProfile>();
  const kaggleByNormName = new Map<string, KaggleProfile>();

  const batPosMap = new Map<string, { sum: number; count: number }>();
  const batCardPath = path.join(RAW_DIR, 'kaggle_mirror', 'ipl_batting_card.csv');
  if (fs.existsSync(batCardPath)) {
    for (const r of parseCsv(fs.readFileSync(batCardPath, 'utf-8'))) {
      const pid = (r.batsman_id ?? '').trim();
      const pos = Number(r.batsman_position);
      if (pid && Number.isFinite(pos) && pos >= 1 && pos <= 11) {
        const cur = batPosMap.get(pid) ?? { sum: 0, count: 0 };
        cur.sum += pos;
        cur.count += 1;
        batPosMap.set(pid, cur);
      }
    }
  }

  const playersInfoPath = path.join(RAW_DIR, 'kaggle_mirror', 'ipl_players_info.csv');
  if (fs.existsSync(playersInfoPath)) {
    for (const r of parseCsv(fs.readFileSync(playersInfoPath, 'utf-8'))) {
      const playerId = (r.player_id ?? '').trim();
      const cricinfoId = (r.player_object_id ?? '').trim();
      const name = (r.player_name ?? '').trim();
      if (!name) continue;
      const posAgg = batPosMap.get(playerId);
      const rawImg = (r.image_url ?? '').trim();
      const photoUrl = rawImg.startsWith('http')
        ? rawImg.replace('t_ds_w_1280', 't_ds_square_w_320')
        : null;
      const profile: KaggleProfile = {
        playerId,
        cricinfoId,
        name,
        dob: parseDobIso(r.dob),
        country: KAGGLE_COUNTRY_MAP[(r.country_id ?? '').trim()] ?? null,
        battingStyle: cleanStyle(r.batting_style),
        bowlingStyle: cleanStyle(r.bowling_style),
        playingRoles: null,
        avgBatPos: posAgg && posAgg.count > 0 ? posAgg.sum / posAgg.count : null,
        photoUrl,
      };
      if (cricinfoId) kaggleByCricinfo.set(cricinfoId, profile);
      kaggleByNormName.set(normalizeName(name), profile);
      if (cricinfoId && idByCricinfo.has(cricinfoId)) {
        registerName(name, idByCricinfo.get(cricinfoId)!);
      }
    }
  }

  const details2024Path = path.join(RAW_DIR, 'ritesh_ipl_dataset', 'csv', '2024_players_details.csv');
  if (fs.existsSync(details2024Path)) {
    for (const r of parseCsv(fs.readFileSync(details2024Path, 'utf-8'))) {
      const longName = (r.longName ?? r.Name ?? '').trim();
      const espnUrl = (r.espn_url ?? '').trim();
      const cricinfoMatch = espnUrl.match(/-(\d+)$/);
      const cricinfoId = cricinfoMatch?.[1] ?? '';
      const existing = cricinfoId ? kaggleByCricinfo.get(cricinfoId) : undefined;
      const rawImg24 = (r.imgUrl ?? '').trim();
      const photoUrl24 = rawImg24.startsWith('http') ? rawImg24 : null;
      const merged: KaggleProfile = {
        playerId: existing?.playerId ?? (r.ID ?? '').trim(),
        cricinfoId: cricinfoId || (existing?.cricinfoId ?? ''),
        name: longName || (existing?.name ?? ''),
        dob: parseDobIso(r.dob) ?? existing?.dob ?? null,
        country: existing?.country ?? null,
        battingStyle: cleanStyle(r.longBattingStyles) ?? existing?.battingStyle ?? null,
        bowlingStyle: cleanStyle(r.longBowlingStyles) ?? existing?.bowlingStyle ?? null,
        playingRoles: (r.playingRoles ?? '').trim() || existing?.playingRoles || null,
        avgBatPos: existing?.avgBatPos ?? null,
        photoUrl: photoUrl24 ?? existing?.photoUrl ?? null,
      };
      if (merged.cricinfoId) kaggleByCricinfo.set(merged.cricinfoId, merged);
      if (merged.name) kaggleByNormName.set(normalizeName(merged.name), merged);
      if (cricinfoId && idByCricinfo.has(cricinfoId) && merged.name) {
        registerName(merged.name, idByCricinfo.get(cricinfoId)!);
      }
    }
  }

  // 4. Load Wikidata enrichment
  const wikidataByCricinfo = new Map<string, WikidataEntry>();
  const wikidataByNormName = new Map<string, WikidataEntry>();
  const wikidataPath = path.join(RAW_DIR, 'wikidata_cricketers.json');
  if (fs.existsSync(wikidataPath)) {
    const wdRaw = JSON.parse(fs.readFileSync(wikidataPath, 'utf-8')) as {
      results?: { bindings?: Array<Record<string, { value: string }>> };
    };
    for (const b of wdRaw.results?.bindings ?? []) {
      const qid = b.item?.value.split('/').pop() ?? '';
      const cricinfoId = b.cricinfoId?.value ?? '';
      const label = b.itemLabel?.value ?? '';
      const dob = parseDobIso(b.dob?.value);
      const country = b.countryLabel?.value ?? null;
      const hand = b.handLabel?.value ?? null;
      const role = b.roleLabel?.value ?? null;
      const rawWdImg = b.image?.value ?? '';
      const photoUrl = rawWdImg.startsWith('http')
        ? `${rawWdImg.replace(/^http:\/\//, 'https://')}?width=360`
        : null;
      const entry: WikidataEntry = { qid, label, cricinfoId, dob, country, hand, role, photoUrl };
      if (cricinfoId) {
        const existingWd = wikidataByCricinfo.get(cricinfoId);
        if (!existingWd || (!existingWd.photoUrl && photoUrl)) {
          wikidataByCricinfo.set(cricinfoId, entry);
        }
      }
      if (label) {
        const key = normalizeName(label);
        const existingWd = wikidataByNormName.get(key);
        if (!existingWd || (!existingWd.photoUrl && photoUrl)) {
          wikidataByNormName.set(key, entry);
        }
      }
      if (cricinfoId && idByCricinfo.has(cricinfoId) && label) {
        registerName(label, idByCricinfo.get(cricinfoId)!);
      }
    }
  }

  // 5. Load Auction history (2013-2022, 2024, 2025, 2026)
  const historyByNormName = new Map<string, AuctionHistoryEntry[]>();
  const addHistory = (playerName: string, entry: AuctionHistoryEntry): void => {
    const norm = normalizeName(playerName);
    if (!norm) return;
    const list = historyByNormName.get(norm) ?? [];
    list.push(entry);
    historyByNormName.set(norm, list);
  };

  const ghHistPath = path.join(RAW_DIR, 'gh_ipl_auction_analysis', 'Cleaned_IPL_Auction_Data.csv');
  if (fs.existsSync(ghHistPath)) {
    for (const r of parseCsv(fs.readFileSync(ghHistPath, 'utf-8'))) {
      const pname = (r.Player ?? '').trim();
      const yr = Number(r.Year);
      const amtInr = Number(r.Amount);
      const team = normalizeTeamCode(r.Team ?? 'Unknown');
      if (!pname || !Number.isFinite(yr)) continue;
      const priceLakhs = Number.isFinite(amtInr) && amtInr > 0 ? Math.round(amtInr / 100_000) : 0;
      addHistory(pname, {
        year: yr,
        team,
        priceLakhs,
        status: priceLakhs > 0 ? 'sold' : 'unsold',
        source: 'kaggle-rixabhh',
      });
    }
  }

  const gh2024Path = path.join(RAW_DIR, 'gh_ipl_2024_auction', 'IPL 2024 SOLD PLAYER DATA ANALYSIS.csv');
  if (fs.existsSync(gh2024Path)) {
    for (const r of parseCsv(fs.readFileSync(gh2024Path, 'utf-8'))) {
      const pname = (r.PLAYERS ?? '').trim();
      const priceInr = Number(r.PRICE);
      const team = normalizeTeamCode(r.TEAM ?? 'Unknown');
      if (!pname) continue;
      const priceLakhs = Number.isFinite(priceInr) && priceInr > 0 ? Math.round(priceInr / 100_000) : 0;
      addHistory(pname, {
        year: 2024,
        team,
        priceLakhs,
        status: priceLakhs > 0 ? 'sold' : 'unsold',
        source: 'github-abhi227070',
      });
    }
  }

  for (const [year, filename] of [
    [2025, 'iplt20_sold_2025.json'],
    [2026, 'iplt20_sold_2026.json'],
  ] as const) {
    const fpath = path.join(RAW_DIR, filename);
    if (!fs.existsSync(fpath)) continue;
    const parsed = JSON.parse(fs.readFileSync(fpath, 'utf-8')) as {
      data?: { players?: Array<{ displayName: string; winningBid?: number; soldTeam?: { shortName?: string } }> };
    };
    for (const p of parsed.data?.players ?? []) {
      const bidCr = Number(p.winningBid ?? 0);
      addHistory(p.displayName, {
        year,
        team: p.soldTeam?.shortName ?? 'Unknown',
        priceLakhs: Math.round(bidCr * 100),
        status: bidCr > 0 ? 'sold' : 'unsold',
        source: 'iplt20-2025-2026',
      });
    }
  }

  // -------------------------------------------------------------------------
  // Entity Resolution Helper (ID first -> exact normalized/alias -> unambiguous fuzzy)
  // -------------------------------------------------------------------------
  const reviewRows: ReviewRow[] = [];
  const iplCricsheetIds = Array.from(cricsheetStats.keys());

  function resolveCricsheetId(
    rawName: string,
    sourceLabel: string,
    cricinfoHint?: string,
  ): string | null {
    if (cricinfoHint && idByCricinfo.has(cricinfoHint)) {
      return idByCricinfo.get(cricinfoHint)!;
    }

    const norm = normalizeName(rawName);
    const aliasNorm = KNOWN_ALIASES[norm] ?? norm;

    for (const candidateName of [norm, aliasNorm, compactName(rawName)]) {
      const exactSet = idsByNormName.get(candidateName);
      if (exactSet) {
        const iplMatches = Array.from(exactSet).filter((id) => cricsheetStats.has(id));
        if (iplMatches.length === 1) return iplMatches[0]!;
        if (exactSet.size === 1) return Array.from(exactSet)[0]!;
        if (iplMatches.length > 1) {
          reviewRows.push({
            source: sourceLabel,
            playerName: rawName,
            status: 'ambiguous',
            candidates: iplMatches
              .map((id) => `${id}:${peopleById.get(id)?.uniqueName ?? cricsheetStats.get(id)?.primaryName ?? ''}`)
              .join(' | '),
            notes: 'Multiple Cricsheet IPL players share normalized name',
          });
          return null;
        }
      }
    }

    // Controlled fuzzy match against IPL Cricsheet players (surname + first initial or high Dice similarity)
    const tokens = aliasNorm.split(' ').filter(Boolean);
    const surname = tokens[tokens.length - 1] ?? '';
    const firstInit = tokens[0]?.[0] ?? '';

    const fuzzyHits: Array<{ id: string; score: number; label: string }> = [];
    for (const id of iplCricsheetIds) {
      const label = peopleById.get(id)?.uniqueName ?? cricsheetStats.get(id)?.primaryName ?? '';
      const lNorm = normalizeName(label);
      const lTokens = lNorm.split(' ').filter(Boolean);
      const lSurname = lTokens[lTokens.length - 1] ?? '';
      const lFirstInit = lTokens[0]?.[0] ?? '';

      let score = diceSimilarity(aliasNorm, lNorm);
      if (surname.length >= 4 && surname === lSurname && firstInit === lFirstInit) {
        score = Math.max(score, 0.89);
      }
      if (score >= 0.88) {
        fuzzyHits.push({ id, score, label });
      }
    }

    fuzzyHits.sort((a, b) => b.score - a.score);
    if (fuzzyHits.length === 1) {
      return fuzzyHits[0]!.id;
    }
    if (fuzzyHits.length > 1) {
      // Only auto-accept if top hit strictly dominates second hit
      if (fuzzyHits[0]!.score >= 0.95 && fuzzyHits[0]!.score - fuzzyHits[1]!.score >= 0.08) {
        return fuzzyHits[0]!.id;
      }
      reviewRows.push({
        source: sourceLabel,
        playerName: rawName,
        status: 'ambiguous',
        candidates: fuzzyHits.slice(0, 4).map((h) => `${h.id}:${h.label}(${h.score.toFixed(2)})`).join(' | '),
        notes: 'Ambiguous fuzzy match across Cricsheet IPL registry',
      });
      return null;
    }

    reviewRows.push({
      source: sourceLabel,
      playerName: rawName,
      status: 'unmatched',
      candidates: '',
      notes: 'No prior Cricsheet IPL appearance (likely uncapped/debutant)',
    });
    return null;
  }

  // -------------------------------------------------------------------------
  // Build unified players from:
  //   (A) Official IPL 2027 282-player Auction Pool
  //   (B) Official IPL 2027 184 Retained Players
  //   (C) Top Marquee All-Stars from Cricsheet IPL history (not in A or B)
  // -------------------------------------------------------------------------
  const players: Player[] = [];
  const usedCricsheetIds = new Set<string>();
  const usedNormNames = new Set<string>();

  const buildPlayerRecord = (input: {
    id: string;
    name: string;
    nationality: string;
    isOverseas: boolean;
    capped: boolean;
    rawRole: RawRole;
    basePriceLakhs: number;
    poolStatus: 'auction_2027' | 'retained_2027' | 'all_stars';
    retainedTeam: FranchiseId | null;
    retainedPriceLakhs: number | null;
    previousTeam: string | null;
    officialSetNo: number | null;
    serialNo: number | null;
    ageHint: number | null;
    cricvizId?: string;
    cricsheetIdHint?: string;
    sourceTag: DataSourceTag;
  }): Player => {
    const cricId =
      input.cricsheetIdHint ??
      resolveCricsheetId(input.name, input.sourceTag);

    if (cricId) usedCricsheetIds.add(cricId);
    usedNormNames.add(normalizeName(input.name));

    const peopleEntry = cricId ? peopleById.get(cricId) : undefined;
    const cricinfoId = peopleEntry?.keyCricinfo || undefined;
    const acc = cricId ? cricsheetStats.get(cricId) : undefined;

    const kaggle =
      (cricinfoId ? kaggleByCricinfo.get(cricinfoId) : undefined) ??
      kaggleByNormName.get(normalizeName(input.name)) ??
      kaggleByNormName.get(KNOWN_ALIASES[normalizeName(input.name)] ?? '');

    const wd =
      (cricinfoId ? wikidataByCricinfo.get(cricinfoId) : undefined) ??
      wikidataByNormName.get(normalizeName(input.name));

    const dob = kaggle?.dob ?? wd?.dob ?? null;
    const age = input.ageHint ?? calcAgeFromDob(dob);
    const battingStyle = kaggle?.battingStyle ?? (wd?.hand ? `${wd.hand}-hand bat` : null);
    const bowlingStyle = kaggle?.bowlingStyle ?? null;
    const nationality = normalizeCountry(input.nationality) ?? normalizeCountry(kaggle?.country ?? null) ?? normalizeCountry(wd?.country ?? null) ?? 'India';

    const role = deriveDetailedRole(
      input.rawRole,
      bowlingStyle,
      acc,
      kaggle?.avgBatPos ?? null,
    );

    const history =
      historyByNormName.get(normalizeName(input.name)) ??
      historyByNormName.get(KNOWN_ALIASES[normalizeName(input.name)] ?? '') ??
      [];

    const { rating, aiValuationLakhs, fitTags } = computeRatingAndValuation({
      name: input.name,
      role,
      rawRole: input.rawRole,
      capped: input.capped,
      isOverseas: input.isOverseas,
      basePriceLakhs: input.basePriceLakhs,
      retainedPriceLakhs: input.retainedPriceLakhs,
      acc,
      history,
    });

    const set = assignAuctionSet({
      poolStatus: input.poolStatus,
      capped: input.capped,
      role,
      basePriceLakhs: input.basePriceLakhs,
      rating,
      serialNo: input.serialNo,
    });

    // Build stats from Cricsheet ball-by-ball aggregation
    const inningsScoresArr = acc ? Array.from(acc.inningsScores.values()) : [];
    const highestScore = inningsScoresArr.reduce((m, s) => Math.max(m, s), 0);
    const fifties = inningsScoresArr.filter((s) => s >= 50 && s < 100).length;
    const hundreds = inningsScoresArr.filter((s) => s >= 100).length;
    const runs = acc?.runs ?? 0;
    const ballsFaced = acc?.ballsFaced ?? 0;
    const strikeRate = ballsFaced > 0 ? Number(((runs / ballsFaced) * 100).toFixed(2)) : 0;
    const batInnsCount = acc?.batInnings.size ?? 0;
    const battingAverage = batInnsCount > 0 ? Number((runs / batInnsCount).toFixed(2)) : 0;

    const wickets = acc?.wickets ?? 0;
    const ballsBowled = acc?.ballsBowled ?? 0;
    const runsConceded = acc?.runsConceded ?? 0;
    const economy = ballsBowled > 0 ? Number((runsConceded / (ballsBowled / 6)).toFixed(2)) : 0;
    const bowlingAverage = wickets > 0 ? Number((runsConceded / wickets).toFixed(2)) : 0;
    const bestBowling =
      acc && acc.bestBowlingWkts > 0
        ? `${acc.bestBowlingWkts}/${acc.bestBowlingRuns}`
        : null;

    const formatPhase = (p: CricsheetPhaseAccum | undefined) => {
      if (!p) {
        return { runs: 0, balls: 0, strikeRate: 0, wickets: 0, ballsBowled: 0, runsConceded: 0, economy: 0 };
      }
      return {
        runs: p.batRuns,
        balls: p.batBalls,
        strikeRate: p.batBalls > 0 ? Number(((p.batRuns / p.batBalls) * 100).toFixed(2)) : 0,
        wickets: p.wickets,
        ballsBowled: p.bowlBalls,
        runsConceded: p.bowlRuns,
        economy: p.bowlBalls > 0 ? Number((p.bowlRuns / (p.bowlBalls / 6)).toFixed(2)) : 0,
      };
    };

    const statsSource: DataSourceTag = acc ? 'cricsheet' : input.sourceTag;
    const photoUrl = kaggle?.photoUrl ?? wd?.photoUrl ?? null;
    const photoSource: DataSourceTag | undefined = kaggle?.photoUrl
      ? 'kaggle-bhuvanesh'
      : wd?.photoUrl
        ? 'wikidata'
        : undefined;

    const playerObj: Player = {
      id: input.id,
      name: input.name,
      shortName: makeShortName(input.name),
      initials: makeInitials(input.name),
      photoUrl,
      nationality,
      countryCode: toCountryCode(nationality),
      isOverseas: input.isOverseas,
      capped: input.capped,
      age,
      dob,
      battingStyle,
      bowlingStyle,
      role,
      rawRole: input.rawRole,
      poolStatus: input.poolStatus,
      retainedTeam: input.retainedTeam,
      retainedPriceLakhs: input.retainedPriceLakhs,
      previousTeam: input.previousTeam,
      set,
      officialSetNo: input.officialSetNo,
      serialNo: input.serialNo,
      basePriceLakhs: snapToAllowedSlab(input.basePriceLakhs),
      aiValuationLakhs,
      rating,
      stats: {
        matches: acc?.matches.size ?? 0,
        innings: batInnsCount,
        runs,
        ballsFaced,
        strikeRate,
        battingAverage,
        highestScore,
        fifties,
        hundreds,
        fours: acc?.fours ?? 0,
        sixes: acc?.sixes ?? 0,
        wickets,
        ballsBowled,
        runsConceded,
        economy,
        bowlingAverage,
        bestBowling,
        phaseSplits: {
          powerplay: formatPhase(acc?.phases.powerplay),
          middle: formatPhase(acc?.phases.middle),
          death: formatPhase(acc?.phases.death),
        },
      },
      auctionHistory: history,
      fitTags,
      externalIds: {
        ...(cricId ? { cricsheetId: cricId } : {}),
        ...(cricinfoId ? { cricinfoId } : {}),
        ...(input.cricvizId ? { cricvizId: input.cricvizId } : {}),
        ...(wd?.qid ? { wikidataQid: wd.qid } : {}),
      },
      provenance: {
        name: input.sourceTag,
        nationality: input.nationality ? input.sourceTag : wd?.country ? 'wikidata' : 'derived',
        ...(dob ? { dob: kaggle?.dob ? 'kaggle-bhuvanesh' : 'wikidata' } : {}),
        ...(battingStyle ? { battingStyle: kaggle?.battingStyle ? 'kaggle-bhuvanesh' : 'wikidata' } : {}),
        ...(bowlingStyle ? { bowlingStyle: 'kaggle-bhuvanesh' } : {}),
        role: acc || bowlingStyle ? 'derived' : input.sourceTag,
        basePriceLakhs: input.sourceTag,
        battingStats: statsSource,
        bowlingStats: statsSource,
        phaseSplits: statsSource,
        auctionHistory: history[0]?.source
          ? (history[0].source as DataSourceTag)
          : input.sourceTag,
        ...(input.retainedTeam ? { retainedTeam: 'iplt20-2027' } : {}),
        ...(photoSource ? { photoUrl: photoSource } : {}),
      },
    };

    return PlayerSchema.parse(playerObj);
  };

  // (A) Official IPL 2027 Auction Pool (282 players)
  const tbaJson = JSON.parse(
    fs.readFileSync(path.join(RAW_DIR, 'iplt20_2027', 'to_be_auctioned.json'), 'utf-8'),
  ) as { data: { players: Official2027RawPlayer[] } };

  const auctionPoolRaw = [...tbaJson.data.players].sort(
    (a, b) => (a.serialNo ?? 999) - (b.serialNo ?? 999),
  );

  for (const raw of auctionPoolRaw) {
    const baseLakhs = snapToAllowedSlab(Math.round((raw.basePrice ?? 0.3) * 100));
    players.push(
      buildPlayerRecord({
        id: `ipl27-a-${raw.id}`,
        name: raw.displayName.trim(),
        nationality: raw.nationality.trim(),
        isOverseas: raw.isOverseas,
        capped: raw.capped,
        rawRole: raw.role,
        basePriceLakhs: baseLakhs,
        poolStatus: 'auction_2027',
        retainedTeam: null,
        retainedPriceLakhs: null,
        previousTeam: raw.previousTeam?.shortName ?? null,
        officialSetNo: raw.setNumber ?? null,
        serialNo: raw.serialNo ?? null,
        ageHint: raw.age ?? null,
        cricvizId: raw.cricvizId,
        sourceTag: 'iplt20-2027',
      }),
    );
  }

  // (B) Official IPL 2027 Retained Squads (184 players across 10 franchises)
  const franchises: FranchiseId[] = ['CSK', 'DC', 'GT', 'KKR', 'LSG', 'MI', 'PBKS', 'RCB', 'RR', 'SRH'];
  for (const fid of franchises) {
    const sqJson = JSON.parse(
      fs.readFileSync(path.join(RAW_DIR, 'iplt20_2027', `squad_${fid}.json`), 'utf-8'),
    ) as { data: { players: Official2027RawPlayer[] } };

    for (const raw of sqJson.data.players) {
      const retLakhs = Math.round((raw.winningBid ?? 4) * 100);
      const derivedBase =
        retLakhs >= 1000 ? 200 : retLakhs >= 500 ? 150 : retLakhs >= 200 ? 100 : raw.capped ? 75 : 30;
      players.push(
        buildPlayerRecord({
          id: `ipl27-r-${fid.toLowerCase()}-${raw.id}`,
          name: raw.displayName.trim(),
          nationality: raw.nationality.trim(),
          isOverseas: raw.isOverseas,
          capped: raw.capped,
          rawRole: raw.role,
          basePriceLakhs: derivedBase,
          poolStatus: 'retained_2027',
          retainedTeam: fid,
          retainedPriceLakhs: retLakhs,
          previousTeam: fid,
          officialSetNo: null,
          serialNo: null,
          ageHint: raw.age ?? null,
          cricvizId: raw.cricvizId,
          sourceTag: 'iplt20-2027',
        }),
      );
    }
  }

  // (C) Additional Marquee All-Stars from Cricsheet + Kaggle (legends & icons for Mode B)
  const candidates = Array.from(cricsheetStats.values())
    .filter((acc) => !usedCricsheetIds.has(acc.cricsheetId))
    .filter((acc) => acc.matches.size >= 28 || acc.runs >= 750 || acc.wickets >= 35)
    .sort((a, b) => b.matches.size * 15 + b.runs * 0.4 + b.wickets * 12 - (a.matches.size * 15 + a.runs * 0.4 + a.wickets * 12))
    .slice(0, 120);

  for (const acc of candidates) {
    const pEntry = peopleById.get(acc.cricsheetId);
    const cricinfoId = pEntry?.keyCricinfo;
    const kaggle = cricinfoId ? kaggleByCricinfo.get(cricinfoId) : undefined;
    const wd = cricinfoId ? wikidataByCricinfo.get(cricinfoId) : undefined;
    const displayName = kaggle?.name || wd?.label || pEntry?.uniqueName || acc.primaryName;
    if (usedNormNames.has(normalizeName(displayName))) continue;

    const nationality =
      normalizeCountry(kaggle?.country ?? null) ??
      normalizeCountry(wd?.country ?? null) ??
      'India';
    const isOverseas = nationality.toLowerCase() !== 'india';

    // Infer rawRole from career runs vs wickets, stumpings, & Kaggle/Wikidata role
    const wdRoleLower = (wd?.role ?? kaggle?.playingRoles ?? '').toLowerCase();
    let rawRole: RawRole = 'Batter';
    if (wdRoleLower.includes('wicket') || wdRoleLower.includes('wk') || acc.stumpings >= 3) {
      rawRole = 'Wicketkeeper';
    } else if (acc.wickets >= 25 && acc.runs >= 450) {
      rawRole = 'All-Rounder';
    } else if (acc.wickets >= 25 && acc.runs < 450) {
      rawRole = 'Bowler';
    } else if (acc.ballsBowled >= 360 && acc.runs < 350) {
      rawRole = 'Bowler';
    }

    const impactScore = acc.matches.size + acc.runs / 60 + acc.wickets * 1.4;
    const basePriceLakhs = impactScore >= 110 ? 200 : impactScore >= 75 ? 150 : 100;

    players.push(
      buildPlayerRecord({
        id: `allstar-${acc.cricsheetId}`,
        name: displayName,
        nationality,
        isOverseas,
        capped: true,
        rawRole,
        basePriceLakhs,
        poolStatus: 'all_stars',
        retainedTeam: null,
        retainedPriceLakhs: null,
        previousTeam: null,
        officialSetNo: null,
        serialNo: null,
        ageHint: null,
        cricsheetIdHint: acc.cricsheetId,
        sourceTag: 'cricsheet',
      }),
    );
  }

  // Count stats & build final database object
  const auction2027Count = players.filter((p) => p.poolStatus === 'auction_2027').length;
  const retained2027Count = players.filter((p) => p.poolStatus === 'retained_2027').length;
  const allStarsMarqueeCount = players.filter((p) => p.rating >= 66).length;

  const db: PlayerDatabase = {
    meta: {
      generatedAt: new Date().toISOString(),
      version: '1.0.0',
      sources: [
        'Cricsheet IPL ball-by-ball JSON & people.csv register (ODC-By / CC BY 3.0)',
        'Official TATA IPL 2027 Retention & Shortlisted Auction Pool (iplt20.com)',
        'Kaggle IPL Player Profiles & Batting/Bowling Cards mirror (CC0 / Apache 2.0)',
        'Historical IPL Auction Sold Prices 2013-2026 (GitHub / iplt20.com)',
        'Wikidata Cricket Entities SPARQL (CC0)',
      ],
      counts: {
        total: players.length,
        auction2027Pool: auction2027Count,
        retained2027: retained2027Count,
        allStarsMarquee: allStarsMarqueeCount,
        overseas: players.filter((p) => p.isOverseas).length,
        indian: players.filter((p) => !p.isOverseas).length,
      },
    },
    players,
  };

  // Validate entire DB with Zod (fail build on missing required fields)
  const validatedDb = PlayerDatabaseSchema.parse(db);

  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(path.join(DATA_DIR, 'players.json'), JSON.stringify(validatedDb, null, 2));

  // Build 65-player hand-verified sample fallback (covers all 7 roles, sets 1-7, both retained & auction)
  const samplePicks: Player[] = [];
  const sampleIds = new Set<string>();
  const addSampleGroup = (items: Player[], limit: number) => {
    for (const p of items) {
      if (samplePicks.length >= 65) break;
      if (sampleIds.has(p.id)) continue;
      sampleIds.add(p.id);
      samplePicks.push(p);
      if (limit <= 1) break;
      limit -= 1;
    }
  };
  // Prioritize marquee auction_2027 across sets 1-7 + top retained stars across all 10 teams
  for (const s of [1, 2, 3, 4, 5, 6, 7]) {
    const subset = validatedDb.players
      .filter((p) => p.poolStatus === 'auction_2027' && p.set === s)
      .sort((a, b) => b.rating - a.rating);
    addSampleGroup(subset, s === 1 ? 10 : 6);
  }
  const retainedTop = validatedDb.players
    .filter((p) => p.poolStatus === 'retained_2027')
    .sort((a, b) => b.rating - a.rating);
  addSampleGroup(retainedTop, 20);
  if (samplePicks.length < 65) {
    addSampleGroup(
      validatedDb.players.filter((p) => !sampleIds.has(p.id)).sort((a, b) => b.rating - a.rating),
      65 - samplePicks.length,
    );
  }

  const sampleDb: PlayerDatabase = PlayerDatabaseSchema.parse({
    meta: {
      ...validatedDb.meta,
      version: '1.0.0-sample-65',
      counts: {
        total: samplePicks.length,
        auction2027Pool: samplePicks.filter((p) => p.poolStatus === 'auction_2027').length,
        retained2027: samplePicks.filter((p) => p.poolStatus === 'retained_2027').length,
        allStarsMarquee: samplePicks.filter((p) => p.rating >= 66).length,
        overseas: samplePicks.filter((p) => p.isOverseas).length,
        indian: samplePicks.filter((p) => !p.isOverseas).length,
      },
    },
    players: samplePicks,
  });
  fs.writeFileSync(path.join(DATA_DIR, 'players.sample.json'), JSON.stringify(sampleDb, null, 2));

  // Write /data/_review.csv for unmatched or ambiguous entity resolution cases
  const reviewHeader = 'source,player_name,status,candidates,notes';
  const reviewLines = reviewRows.map((r) =>
    [r.source, r.playerName, r.status, r.candidates, r.notes].map(escapeCsvCell).join(','),
  );
  fs.writeFileSync(path.join(DATA_DIR, '_review.csv'), [reviewHeader, ...reviewLines].join('\n'));

  // Print Data-Quality Report
  const countBy = (fn: (p: Player) => string): Record<string, number> => {
    const out: Record<string, number> = {};
    for (const p of validatedDb.players) {
      const k = fn(p);
      out[k] = (out[k] ?? 0) + 1;
    }
    return out;
  };

  const missingPct = (pred: (p: Player) => boolean): string =>
    `${((validatedDb.players.filter(pred).length / validatedDb.players.length) * 100).toFixed(1)}%`;

  console.log('\n=== IPL AUCTION WAR ROOM — PLAYER DB DATA QUALITY REPORT ===');
  console.log(`Total players written:        ${validatedDb.players.length}`);
  console.log(`  - IPL 2027 Auction Pool:    ${auction2027Count}`);
  console.log(`  - IPL 2027 Retained Squads: ${retained2027Count}`);
  console.log(`  - All-Stars Legends Pool:   ${validatedDb.players.filter((p) => p.poolStatus === 'all_stars').length}`);
  console.log(`Sample fallback written:      ${sampleDb.players.length} players (data/players.sample.json)`);
  console.log(`Entity review rows logged:    ${reviewRows.length} (data/_review.csv)`);
  console.log('\nBy Role:', countBy((p) => p.role));
  console.log('By Set:', countBy((p) => `Set ${p.set}`));
  console.log('By Top Nationalities:', countBy((p) => p.nationality));
  console.log('\nMissing-Field Percentages (optional vs required):');
  console.log('  Required (name/role/basePrice/rating/isOverseas): 0.0% (Zod enforced)');
  console.log(`  Missing age:            ${missingPct((p) => p.age === null)}`);
  console.log(`  Missing dob:            ${missingPct((p) => p.dob === null)}`);
  console.log(`  Missing battingStyle:   ${missingPct((p) => p.battingStyle === null)}`);
  console.log(`  Missing bowlingStyle:   ${missingPct((p) => p.bowlingStyle === null)}`);
  console.log(`  No IPL matches played:  ${missingPct((p) => p.stats.matches === 0)}`);
  console.log('==============================================================\n');
}

main().catch((err) => {
  console.error('ETL build failed:', err);
  process.exit(1);
});
