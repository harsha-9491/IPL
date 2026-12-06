import type { FranchiseId, Player, PlayerRole } from '@/lib/schemas/player';
import {
  AUCTION_CAP_LAKHS,
  FRANCHISE_CONFIGS,
  MIN_BASE_PRICE_LAKHS,
} from './constants';
import { hashSeed, nextRandom } from './rng';
import type {
  AuctionPresetMode,
  AuctionState,
  BotPersonality,
  FranchiseState,
  LobbyRoomMode,
  RosterEntry,
} from './types';

const BOT_PERSONALITIES: readonly BotPersonality[] = [
  'aggressive',
  'value_hunter',
  'balanced',
  'star_chaser',
];

const PERSONALITY_BY_FRANCHISE: Record<FranchiseId, BotPersonality> = {
  LSG: 'aggressive',
  KKR: 'star_chaser',
  SRH: 'aggressive',
  DC: 'balanced',
  MI: 'star_chaser',
  CSK: 'value_hunter',
  RR: 'value_hunter',
  PBKS: 'aggressive',
  RCB: 'star_chaser',
  GT: 'balanced',
};

function emptyRoleCounts(): Record<PlayerRole, number> {
  return {
    Opener: 0,
    'Middle Order': 0,
    Finisher: 0,
    WK: 0,
    Pace: 0,
    Spin: 0,
    'All-Rounder': 0,
  };
}

function seededShuffle<T>(items: T[], initialSeed: number): { items: T[]; seed: number } {
  const arr = [...items];
  let seed = initialSeed;
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const [r, nextSeed] = nextRandom(seed);
    seed = nextSeed;
    const j = Math.floor(r * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j]!;
    arr[j] = tmp!;
  }
  return { items: arr, seed };
}

export interface CreateAuctionOptions {
  players: Player[];
  mode: AuctionPresetMode;
  roomMode: LobbyRoomMode;
  roomCode?: string;
  humanTeamId?: FranchiseId | null;
  humanName?: string;
  rtmEnabled?: boolean;
  seed?: number | string;
}

export function createInitialAuctionState(options: CreateAuctionOptions): AuctionState {
  const {
    players,
    mode,
    roomMode,
    roomCode = 'IPL-2027',
    humanTeamId = 'CSK',
    humanName = 'War Room GM',
    rtmEnabled = false,
    seed = `${roomCode}-${mode}`,
  } = options;

  let rngSeed = typeof seed === 'number' ? seed >>> 0 : hashSeed(seed);

  const playersById: Record<string, Player> = {};
  for (const p of players) {
    playersById[p.id] = p;
  }

  const franchises = {} as Record<FranchiseId, FranchiseState>;
  for (let idx = 0; idx < FRANCHISE_CONFIGS.length; idx += 1) {
    const cfg = FRANCHISE_CONFIGS[idx]!;
    const isHuman = humanTeamId === cfg.id;
    const initialPurseLakhs =
      mode === 'IPL_2027' ? cfg.modeAPurseLakhs : AUCTION_CAP_LAKHS;
    const personality =
      PERSONALITY_BY_FRANCHISE[cfg.id] ?? BOT_PERSONALITIES[idx % BOT_PERSONALITIES.length]!;

    franchises[cfg.id] = {
      id: cfg.id,
      name: cfg.name,
      shortName: cfg.shortName,
      purseLakhs: initialPurseLakhs,
      initialPurseLakhs,
      roster: [],
      overseasCount: 0,
      roleCounts: emptyRoleCounts(),
      controllerType: isHuman ? 'human' : 'bot',
      controllerName: isHuman ? humanName : `${cfg.shortName} AI`,
      personality,
      isConnected: true,
      copilotActive: false,
      consecutiveMissedTurns: 0,
      acceleratedNominationsUsed: 0,
    };
  }

  // Populate real retained squads in Mode A (IPL 2027 Mini-Auction)
  if (mode === 'IPL_2027') {
    for (const p of players) {
      if (p.poolStatus === 'retained_2027' && p.retainedTeam) {
        const team = franchises[p.retainedTeam];
        if (!team) continue;
        const entry: RosterEntry = {
          playerId: p.id,
          acquiredPriceLakhs: p.retainedPriceLakhs ?? MIN_BASE_PRICE_LAKHS,
          isRetained: true,
          rtmUsed: false,
          boughtAtSet: 0,
        };
        team.roster.push(entry);
        if (p.isOverseas) team.overseasCount += 1;
        team.roleCounts[p.role] += 1;
      }
    }
  }

  // Build ordered auction queue across Sets 1..7
  const eligiblePool =
    mode === 'IPL_2027'
      ? players.filter((p) => p.poolStatus === 'auction_2027')
      : players.length > 160
        ? players.filter((p) => p.poolStatus !== 'auction_2027' || p.capped || p.rating >= 55)
        : players;

  const orderedQueue: string[] = [];
  for (let setNo = 1; setNo <= 7; setNo += 1) {
    const inSet = eligiblePool.filter((p) => p.set === setNo);
    // Group by rating bands then deterministic shuffle within band so stars headline each set
    const elite = inSet.filter((p) => p.rating >= 76);
    const mid = inSet.filter((p) => p.rating >= 60 && p.rating < 76);
    const rest = inSet.filter((p) => p.rating < 60);

    const s1 = seededShuffle(elite, rngSeed);
    const s2 = seededShuffle(mid, s1.seed);
    const s3 = seededShuffle(rest, s2.seed);
    rngSeed = s3.seed;

    for (const p of [...s1.items, ...s2.items, ...s3.items]) {
      orderedQueue.push(p.id);
    }
  }

  const hostTeamId: FranchiseId = humanTeamId ?? 'LSG';

  return {
    roomCode,
    roomMode,
    mode,
    phase: 'LOBBY',
    settings: {
      rtmEnabled,
      speedMultiplier: 1,
    },
    rngSeed,
    hostTeamId,
    localTeamId: humanTeamId,
    franchises,
    playersById,
    queue: orderedQueue,
    currentSet: 1,
    currentPlayerId: null,
    currentBidLakhs: 0,
    currentBidderId: null,
    bidHistory: [],
    phaseStartedAtMs: 0,
    phaseDeadlineMs: 0,
    hammerDeadlineMs: 0,
    rtmCandidateTeamId: null,
    rtmOriginalBidderId: null,
    rtmDeadlineMs: 0,
    isPaused: false,
    pausedRemainingMs: null,
    pausedFromPhase: null,
    soldLedger: [],
    unsoldIds: [],
    acceleratedRoundStarted: false,
    lastHammerResult: null,
    reactions: [],
    votes: {},
    interactedInCurrentLot: [],
    lotNumber: 0,
  };
}
