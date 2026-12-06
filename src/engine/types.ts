import type { FranchiseId, Player, PlayerRole } from '@/lib/schemas/player';
import type { QuickReactionId } from './constants';

export type AuctionPresetMode = 'IPL_2027' | 'ALL_STARS';
export type LobbyRoomMode = 'SOLO' | 'PRIVATE' | 'PUBLIC';

export type AuctionPhase =
  | 'LOBBY'
  | 'PLAYER_ENTRY'
  | 'BIDDING'
  | 'GOING_ONCE'
  | 'GOING_TWICE'
  | 'RTM_PENDING'
  | 'HAMMER'
  | 'NEXT'
  | 'COMPLETED';

export type BotPersonality = 'aggressive' | 'value_hunter' | 'balanced' | 'star_chaser';

export interface RosterEntry {
  playerId: string;
  acquiredPriceLakhs: number;
  isRetained: boolean;
  rtmUsed: boolean;
  boughtAtSet: number;
}

export interface FranchiseState {
  id: FranchiseId;
  name: string;
  shortName: string;
  purseLakhs: number;
  initialPurseLakhs: number;
  roster: RosterEntry[];
  overseasCount: number;
  roleCounts: Record<PlayerRole, number>;
  controllerType: 'human' | 'bot';
  controllerName: string;
  personality: BotPersonality;
  isConnected: boolean;
  copilotActive: boolean;
  consecutiveMissedTurns: number;
  acceleratedNominationsUsed: number;
}

export interface BidEvent {
  id: string;
  teamId: FranchiseId;
  amountLakhs: number;
  timestampMs: number;
  isBot: boolean;
  isCopilot: boolean;
}

export interface SoldRecord {
  playerId: string;
  teamId: FranchiseId;
  priceLakhs: number;
  basePriceLakhs: number;
  rtmUsed: boolean;
  set: number;
  timestampMs: number;
}

export interface HammerResult {
  playerId: string;
  status: 'SOLD' | 'UNSOLD';
  teamId: FranchiseId | null;
  priceLakhs: number;
  rtmUsed: boolean;
  timestampMs: number;
}

export interface FloatingReaction {
  id: string;
  reactionId: QuickReactionId;
  emoji: string;
  label: string;
  senderName: string;
  teamId: FranchiseId | null;
  timestampMs: number;
}

export interface AuctionSettings {
  rtmEnabled: boolean;
  speedMultiplier: 1 | 2 | 3;
}

export interface AuctionState {
  roomCode: string;
  roomMode: LobbyRoomMode;
  mode: AuctionPresetMode;
  phase: AuctionPhase;
  settings: AuctionSettings;
  rngSeed: number;
  hostTeamId: FranchiseId;
  localTeamId: FranchiseId | null;
  franchises: Record<FranchiseId, FranchiseState>;
  playersById: Record<string, Player>;
  queue: string[];
  currentSet: number;
  currentPlayerId: string | null;
  currentBidLakhs: number;
  currentBidderId: FranchiseId | null;
  bidHistory: BidEvent[];
  phaseStartedAtMs: number;
  phaseDeadlineMs: number;
  hammerDeadlineMs: number;
  rtmCandidateTeamId: FranchiseId | null;
  rtmOriginalBidderId: FranchiseId | null;
  rtmDeadlineMs: number;
  isPaused: boolean;
  pausedRemainingMs: number | null;
  pausedFromPhase: AuctionPhase | null;
  soldLedger: SoldRecord[];
  unsoldIds: string[];
  acceleratedRoundStarted: boolean;
  lastHammerResult: HammerResult | null;
  reactions: FloatingReaction[];
  votes: Record<string, FranchiseId>;
  interactedInCurrentLot: FranchiseId[];
  lotNumber: number;
}

export type AuctionAction =
  | { type: 'START_AUCTION'; nowMs: number }
  | { type: 'NOMINATE'; playerId?: string; nowMs: number }
  | {
      type: 'BID';
      teamId: FranchiseId;
      bidLakhs?: number;
      nowMs: number;
      isBot?: boolean;
      isCopilot?: boolean;
    }
  | { type: 'TICK'; nowMs: number }
  | { type: 'HAMMER'; nowMs: number }
  | { type: 'ADVANCE_NEXT'; nowMs: number }
  | { type: 'PAUSE'; nowMs: number }
  | { type: 'RESUME'; nowMs: number }
  | { type: 'USE_RTM'; teamId: FranchiseId; accept: boolean; nowMs: number }
  | { type: 'TOGGLE_RTM'; enabled: boolean }
  | { type: 'SET_SPEED'; speedMultiplier: 1 | 2 | 3 }
  | { type: 'SET_PRESET'; mode: AuctionPresetMode }
  | {
      type: 'CONFIGURE_TEAM';
      teamId: FranchiseId;
      controllerType?: 'human' | 'bot';
      controllerName?: string;
      personality?: BotPersonality;
      copilotActive?: boolean;
    }
  | { type: 'SKIP_PLAYER'; nowMs: number }
  | { type: 'UNDO_LAST_BID'; nowMs: number }
  | { type: 'JUMP_TO_SET'; setNumber: number; nowMs: number }
  | { type: 'TRIGGER_ACCELERATED_ROUND'; nowMs: number; nominatedIds?: string[] }
  | { type: 'END_AUCTION'; nowMs: number }
  | {
      type: 'SEND_REACTION';
      reactionId: QuickReactionId;
      senderName: string;
      teamId: FranchiseId | null;
      nowMs: number;
    }
  | { type: 'VOTE_BEST_SQUAD'; voterId: string; teamId: FranchiseId }
  | { type: 'CLAIM_FRANCHISE'; teamId: FranchiseId; playerName: string }
  | { type: 'RELEASE_FRANCHISE'; teamId: FranchiseId }
  | { type: 'SET_COPILOT'; teamId: FranchiseId; active: boolean }
  | { type: 'SET_CONNECTION'; teamId: FranchiseId; connected: boolean };
