import type { FranchiseId, Player } from '@/lib/schemas/player';
import {
  MAX_OVERSEAS_PLAYERS,
  MAX_SQUAD_SIZE,
  MIN_BASE_PRICE_LAKHS,
  MIN_SQUAD_SIZE,
} from './constants';
import type { AuctionState, FranchiseState } from './types';

export type BidRejectionCode =
  | 'INVALID_PHASE'
  | 'AUCTION_PAUSED'
  | 'NO_ACTIVE_PLAYER'
  | 'UNKNOWN_TEAM'
  | 'ALREADY_LEADING'
  | 'SQUAD_FULL'
  | 'OVERSEAS_FULL'
  | 'INVALID_INCREMENT'
  | 'INSUFFICIENT_PURSE_RESERVE';

export interface BidValidationResult {
  valid: boolean;
  requiredBidLakhs: number;
  maxAllowedBidLakhs: number;
  mandatoryReserveLakhs: number;
  reasonCode?: BidRejectionCode;
  reason?: string;
}

/**
 * Computes the next IPL bid increment in Lakhs:
 * - ₹30L to <₹1Cr (30–99 L): +5 L
 * - ₹1Cr to <₹2Cr (100–199 L): +10 L
 * - ₹2Cr to <₹5Cr (200–499 L): +20 L
 * - ₹5Cr+ (500+ L): +25 L
 */
export function getBidIncrementLakhs(currentBidLakhs: number): number {
  if (currentBidLakhs < 100) return 5;
  if (currentBidLakhs < 200) return 10;
  if (currentBidLakhs < 500) return 20;
  return 25;
}

/**
 * Returns the exact next valid bid amount for the active lot.
 * If no franchise has bid yet (`hasActiveBid === false`), the opening bid is `basePriceLakhs`.
 */
export function getNextBidAmount(
  currentBidLakhs: number,
  hasActiveBid: boolean,
  basePriceLakhs: number,
): number {
  if (!hasActiveBid) {
    return basePriceLakhs;
  }
  return currentBidLakhs + getBidIncrementLakhs(currentBidLakhs);
}

/**
 * Computes how much purse a franchise must reserve to fill remaining mandatory squad slots
 * (minimum squad size 18 at ₹30 L per slot) AFTER acquiring one more player.
 */
export function computeMandatoryReserveLakhs(currentSquadSize: number): number {
  const squadSizeAfterAcquisition = currentSquadSize + 1;
  const remainingMandatorySlots = Math.max(0, MIN_SQUAD_SIZE - squadSizeAfterAcquisition);
  return remainingMandatorySlots * MIN_BASE_PRICE_LAKHS;
}

export function computeMaxAllowedBidLakhs(team: FranchiseState): number {
  const reserve = computeMandatoryReserveLakhs(team.roster.length);
  return Math.max(0, team.purseLakhs - reserve);
}

const BIDDABLE_PHASES = new Set(['PLAYER_ENTRY', 'BIDDING', 'GOING_ONCE', 'GOING_TWICE']);

/**
 * Single pure bid validation function shared across UI, AI bots, and server/transport layers.
 */
export function validateBid(
  state: AuctionState,
  teamId: FranchiseId,
  explicitBidLakhs?: number,
): BidValidationResult {
  const player: Player | undefined = state.currentPlayerId
    ? state.playersById[state.currentPlayerId]
    : undefined;
  const team: FranchiseState | undefined = state.franchises[teamId];

  const basePrice = player?.basePriceLakhs ?? MIN_BASE_PRICE_LAKHS;
  const hasActiveBid = state.currentBidderId !== null;
  const requiredBidLakhs = getNextBidAmount(state.currentBidLakhs, hasActiveBid, basePrice);

  const mandatoryReserveLakhs = team ? computeMandatoryReserveLakhs(team.roster.length) : 0;
  const maxAllowedBidLakhs = team ? Math.max(0, team.purseLakhs - mandatoryReserveLakhs) : 0;

  if (state.isPaused) {
    return {
      valid: false,
      requiredBidLakhs,
      maxAllowedBidLakhs,
      mandatoryReserveLakhs,
      reasonCode: 'AUCTION_PAUSED',
      reason: 'Auction is currently paused',
    };
  }

  if (!BIDDABLE_PHASES.has(state.phase)) {
    return {
      valid: false,
      requiredBidLakhs,
      maxAllowedBidLakhs,
      mandatoryReserveLakhs,
      reasonCode: 'INVALID_PHASE',
      reason: `Cannot bid during ${state.phase} phase`,
    };
  }

  if (!player) {
    return {
      valid: false,
      requiredBidLakhs,
      maxAllowedBidLakhs,
      mandatoryReserveLakhs,
      reasonCode: 'NO_ACTIVE_PLAYER',
      reason: 'No active player on the stage',
    };
  }

  if (!team) {
    return {
      valid: false,
      requiredBidLakhs,
      maxAllowedBidLakhs,
      mandatoryReserveLakhs,
      reasonCode: 'UNKNOWN_TEAM',
      reason: `Unknown franchise ${teamId}`,
    };
  }

  if (state.currentBidderId === teamId) {
    return {
      valid: false,
      requiredBidLakhs,
      maxAllowedBidLakhs,
      mandatoryReserveLakhs,
      reasonCode: 'ALREADY_LEADING',
      reason: 'Your franchise already holds the highest bid',
    };
  }

  if (team.roster.length >= MAX_SQUAD_SIZE) {
    return {
      valid: false,
      requiredBidLakhs,
      maxAllowedBidLakhs,
      mandatoryReserveLakhs,
      reasonCode: 'SQUAD_FULL',
      reason: `Squad is full (${MAX_SQUAD_SIZE}/${MAX_SQUAD_SIZE})`,
    };
  }

  if (player.isOverseas && team.overseasCount >= MAX_OVERSEAS_PLAYERS) {
    return {
      valid: false,
      requiredBidLakhs,
      maxAllowedBidLakhs,
      mandatoryReserveLakhs,
      reasonCode: 'OVERSEAS_FULL',
      reason: `Overseas limit reached (${MAX_OVERSEAS_PLAYERS}/${MAX_OVERSEAS_PLAYERS})`,
    };
  }

  if (explicitBidLakhs !== undefined && explicitBidLakhs !== requiredBidLakhs) {
    return {
      valid: false,
      requiredBidLakhs,
      maxAllowedBidLakhs,
      mandatoryReserveLakhs,
      reasonCode: 'INVALID_INCREMENT',
      reason: `Expected exact bid of ${requiredBidLakhs}L`,
    };
  }

  if (requiredBidLakhs > maxAllowedBidLakhs) {
    return {
      valid: false,
      requiredBidLakhs,
      maxAllowedBidLakhs,
      mandatoryReserveLakhs,
      reasonCode: 'INSUFFICIENT_PURSE_RESERVE',
      reason:
        mandatoryReserveLakhs > 0
          ? `Insufficient purse after reserving ₹${mandatoryReserveLakhs}L for remaining mandatory slots`
          : 'Bid exceeds remaining purse',
    };
  }

  return {
    valid: true,
    requiredBidLakhs,
    maxAllowedBidLakhs,
    mandatoryReserveLakhs,
  };
}

/**
 * Checks whether a franchise can exercise Right To Match (RTM) for a hammered player.
 */
export function canUseRtm(
  state: AuctionState,
  teamId: FranchiseId,
  player: Player,
  winningBidLakhs: number,
): boolean {
  if (!state.settings.rtmEnabled) return false;
  if (state.currentBidderId === teamId) return false;
  const team = state.franchises[teamId];
  if (!team) return false;
  if (team.roster.length >= MAX_SQUAD_SIZE) return false;
  if (player.isOverseas && team.overseasCount >= MAX_OVERSEAS_PLAYERS) return false;
  const maxAllowed = computeMaxAllowedBidLakhs(team);
  return winningBidLakhs <= maxAllowed;
}
