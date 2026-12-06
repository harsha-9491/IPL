import type { FranchiseId, Player } from '@/lib/schemas/player';
import { MAX_OVERSEAS_PLAYERS, MAX_SQUAD_SIZE } from './constants';
import { hashSeed, nextRandom } from './rng';
import { assessSquadFit } from './squadFit';
import type { AuctionState, FranchiseState } from './types';
import { canUseRtm, computeMaxAllowedBidLakhs, validateBid } from './validation';

export interface BotBidDecision {
  teamId: FranchiseId;
  bidLakhs: number;
  delayMs: number;
  isCopilot: boolean;
  ceilingLakhs: number;
}

export function computeBotCeilingLakhs(
  state: AuctionState,
  team: FranchiseState,
  player: Player,
): number {
  const maxAllowed = computeMaxAllowedBidLakhs(team);
  if (maxAllowed < player.basePriceLakhs) return 0;

  const fit = assessSquadFit(team, player);
  if (fit.level === 'blocked') return 0;

  // Base valuation ceiling
  let mult = 1.0;
  switch (team.personality) {
    case 'aggressive':
      mult = 1.15;
      break;
    case 'star_chaser':
      mult = player.rating >= 76 || player.set === 1 ? 1.24 : 0.84;
      break;
    case 'value_hunter':
      mult = state.currentBidLakhs <= player.aiValuationLakhs * 0.72 ? 1.06 : 0.88;
      break;
    case 'balanced':
    default:
      mult = 1.0;
      break;
  }

  // Role scarcity factor
  if (fit.level === 'high') mult *= 1.25;
  else if (fit.level === 'medium') mult *= 1.04;
  else mult *= 0.62;

  // Overseas slot preservation
  if (player.isOverseas) {
    const osLeft = MAX_OVERSEAS_PLAYERS - team.overseasCount;
    if (osLeft <= 0) return 0;
    if (osLeft === 1 && player.rating < 75) mult *= 0.52;
    else if (osLeft >= 3) mult *= 1.04;
  }

  // Purse pacing relative to open slots
  const openSlots = MAX_SQUAD_SIZE - team.roster.length;
  const avgPursePerOpenSlot = openSlots > 0 ? maxAllowed / openSlots : maxAllowed;

  let rawCeiling = player.aiValuationLakhs * mult;

  // Mode A / Mode B purse calibration
  if (state.mode === 'IPL_2027') {
    // In Mini-Auction, teams with huge purses (LSG/KKR/SRH/DC) drive up scarce marquee targets
    const purseScale = Math.max(0.45, Math.min(1.38, team.purseLakhs / 3200));
    rawCeiling *= purseScale;
  } else {
    // In Mega Auction, teams start at 130 Cr; scale modestly for star power vs squad pacing
    const budgetFactor = Math.max(0.5, Math.min(1.25, team.purseLakhs / 6500));
    rawCeiling *= budgetFactor;
  }

  // Never blow > 68% of remaining allowed purse unless only 1-2 slots left or superstar
  if (openSlots >= 4 && player.rating < 84) {
    rawCeiling = Math.min(rawCeiling, Math.max(player.basePriceLakhs, avgPursePerOpenSlot * 2.5));
  }

  // Small deterministic aggression variance per (seed, lot, team) in [0.88, 1.12]
  const lotSeed = hashSeed(`${state.rngSeed}:${state.lotNumber}:${team.id}:${player.id}`);
  const [rand01] = nextRandom(lotSeed);
  const variance = 0.88 + rand01 * 0.24;
  rawCeiling *= variance;

  // If desperate for slots late (openSlots > 0 and few players left or low bid), allow basePrice floor
  if (fit.level === 'high' && rawCeiling < player.basePriceLakhs && maxAllowed >= player.basePriceLakhs) {
    rawCeiling = player.basePriceLakhs;
  }

  const rounded = Math.floor(rawCeiling / 5) * 5;
  return Math.min(maxAllowed, rounded);
}

/**
 * Evaluates all AI-controlled franchises (plus human teams in AI Co-Pilot mode)
 * and selects the fastest-reacting valid bid, with a human-like delay in [300, 2200] ms.
 */
export function pickNextBotBid(state: AuctionState): BotBidDecision | null {
  const player = state.currentPlayerId ? state.playersById[state.currentPlayerId] : undefined;
  if (!player || state.isPaused) return null;

  const eligibleDecisions: BotBidDecision[] = [];

  for (const team of Object.values(state.franchises)) {
    const isAiManaged = team.controllerType === 'bot' || team.copilotActive;
    if (!isAiManaged) continue;

    const validation = validateBid(state, team.id);
    if (!validation.valid) continue;

    const ceilingLakhs = computeBotCeilingLakhs(state, team, player);
    if (validation.requiredBidLakhs > ceilingLakhs) continue;

    // Human-like delay 300–2200 ms (faster for high-urgency bids & aggressive bots)
    const headroomRatio =
      ceilingLakhs > 0 ? (ceilingLakhs - validation.requiredBidLakhs) / ceilingLakhs : 0;
    const delaySeed = hashSeed(`${state.rngSeed}:${state.lotNumber}:${state.bidHistory.length}:${team.id}`);
    const [r] = nextRandom(delaySeed);

    const baseDelay = team.personality === 'aggressive' ? 340 : 520;
    const hesitation = (1 - Math.max(0, Math.min(1, headroomRatio))) * 950;
    const randomJitter = r * 700;
    let delayMs = Math.round(Math.max(300, Math.min(2200, baseDelay + hesitation + randomJitter)));

    if (state.settings.speedMultiplier === 3) {
      delayMs = Math.max(180, Math.round(delayMs * 0.4));
    } else if (state.settings.speedMultiplier === 2) {
      delayMs = Math.max(250, Math.round(delayMs * 0.6));
    }

    eligibleDecisions.push({
      teamId: team.id,
      bidLakhs: validation.requiredBidLakhs,
      delayMs,
      isCopilot: team.controllerType === 'human' && team.copilotActive,
      ceilingLakhs,
    });
  }

  if (eligibleDecisions.length === 0) return null;

  // Pick the bot that reacts fastest
  eligibleDecisions.sort((a, b) => a.delayMs - b.delayMs);
  return eligibleDecisions[0] ?? null;
}

export function decideBotRtm(state: AuctionState, teamId: FranchiseId): boolean {
  const player = state.currentPlayerId ? state.playersById[state.currentPlayerId] : undefined;
  const team = state.franchises[teamId];
  if (!player || !team) return false;
  if (!canUseRtm(state, teamId, player, state.currentBidLakhs)) return false;

  const ceiling = computeBotCeilingLakhs(state, team, player);
  return state.currentBidLakhs <= Math.round(ceiling * 1.05);
}
