import type { Player, PlayerRole } from '@/lib/schemas/player';
import { MAX_OVERSEAS_PLAYERS, MAX_SQUAD_SIZE } from './constants';
import type { FranchiseState } from './types';
import { computeMaxAllowedBidLakhs } from './validation';

export interface SquadFitAssessment {
  level: 'high' | 'medium' | 'covered' | 'blocked';
  label: string;
  detail: string;
}

export const TARGET_ROLE_QUOTAS: Record<PlayerRole, number> = {
  Opener: 2,
  'Middle Order': 3,
  Finisher: 2,
  WK: 2,
  Pace: 4,
  Spin: 2,
  'All-Rounder': 3,
};

export function assessSquadFit(
  team: FranchiseState,
  player: Player,
): SquadFitAssessment {
  if (team.roster.length >= MAX_SQUAD_SIZE) {
    return {
      level: 'blocked',
      label: 'Squad Full',
      detail: `All ${MAX_SQUAD_SIZE} squad slots are occupied.`,
    };
  }
  if (player.isOverseas && team.overseasCount >= MAX_OVERSEAS_PLAYERS) {
    return {
      level: 'blocked',
      label: 'Overseas Cap Reached',
      detail: `Maximum ${MAX_OVERSEAS_PLAYERS} overseas players already signed.`,
    };
  }
  if (computeMaxAllowedBidLakhs(team) < player.basePriceLakhs) {
    return {
      level: 'blocked',
      label: 'Out of Budget',
      detail: 'Insufficient purse after mandatory slot reserve.',
    };
  }

  const count = team.roleCounts[player.role] ?? 0;
  const quota = TARGET_ROLE_QUOTAS[player.role] ?? 2;
  const hasDeathSkill = player.fitTags.includes('Death Bowler') || player.fitTags.includes('Death Hitter');

  if (count === 0) {
    const specialty =
      player.role === 'Pace' && hasDeathSkill
        ? 'Death Bowler'
        : player.role === 'Finisher' && hasDeathSkill
          ? 'Death Finisher'
          : player.role;
    return {
      level: 'high',
      label: `High Need: ${specialty}`,
      detail: `Zero specialists in ${player.role}; fills a critical Playing XI gap.`,
    };
  }

  if (count < quota) {
    return {
      level: 'medium',
      label: `Solid Fit: ${player.role}`,
      detail: `${count}/${quota} target ${player.role} slots filled; upgrades depth.`,
    };
  }

  return {
    level: 'covered',
    label: 'Role Covered',
    detail: `Already hold ${count} ${player.role} options; value-only depth buy.`,
  };
}

export interface PlayingXISlot {
  position: number; // 1..11
  zone: 'TOP_ORDER' | 'MIDDLE_FINISHER' | 'BOWLING_ATTACK';
  expectedLabel: string;
  player: Player | null;
  priceLakhs: number;
  isRetained: boolean;
}

export interface PlayingXIProjection {
  slots: PlayingXISlot[];
  bench: Array<{ player: Player; priceLakhs: number; isRetained: boolean }>;
  missingRoles: string[];
  overseasInXI: number;
}

/**
 * Projects an authentic IPL Playing XI (max 4 overseas) into:
 * - Slots 1–3: Top Order (Openers + Top-order anchors)
 * - Slots 4–7: Middle Order & Finishers (WK + Finishers + All-Rounders)
 * - Slots 8–11: Bowling Attack (Pace + Spin + Bowling All-Rounders)
 */
export function buildPlayingXI(
  team: FranchiseState,
  playersById: Record<string, Player>,
): PlayingXIProjection {
  const entries = team.roster
    .map((r) => ({
      entry: r,
      player: playersById[r.playerId],
    }))
    .filter((item): item is { entry: (typeof team.roster)[number]; player: Player } =>
      Boolean(item.player),
    )
    .sort((a, b) => b.player.rating - a.player.rating);

  const selectedIds = new Set<string>();
  let overseasUsed = 0;

  const canPickForXI = (p: Player): boolean => {
    if (selectedIds.has(p.id)) return false;
    if (p.isOverseas && overseasUsed >= 4) return false;
    return true;
  };

  const pickBest = (predicate: (p: Player) => boolean): (typeof entries)[number] | null => {
    const match = entries.find((item) => canPickForXI(item.player) && predicate(item.player));
    if (!match) return null;
    selectedIds.add(match.player.id);
    if (match.player.isOverseas) overseasUsed += 1;
    return match;
  };

  const slotTemplates: Array<{
    pos: number;
    zone: PlayingXISlot['zone'];
    label: string;
    matcher: (p: Player) => boolean;
  }> = [
    { pos: 1, zone: 'TOP_ORDER', label: 'Opener 1', matcher: (p) => p.role === 'Opener' },
    { pos: 2, zone: 'TOP_ORDER', label: 'Opener 2', matcher: (p) => p.role === 'Opener' || p.role === 'WK' },
    { pos: 3, zone: 'TOP_ORDER', label: 'No. 3 Anchor', matcher: (p) => p.role === 'Middle Order' || p.role === 'Opener' },
    { pos: 4, zone: 'MIDDLE_FINISHER', label: 'Middle Order', matcher: (p) => p.role === 'Middle Order' || p.role === 'WK' },
    { pos: 5, zone: 'MIDDLE_FINISHER', label: 'Wicketkeeper', matcher: (p) => p.role === 'WK' },
    { pos: 6, zone: 'MIDDLE_FINISHER', label: 'Finisher / AR', matcher: (p) => p.role === 'Finisher' || p.role === 'All-Rounder' },
    { pos: 7, zone: 'MIDDLE_FINISHER', label: 'All-Rounder', matcher: (p) => p.role === 'All-Rounder' || p.role === 'Finisher' },
    { pos: 8, zone: 'BOWLING_ATTACK', label: 'Spin Spearhead', matcher: (p) => p.role === 'Spin' || (p.role === 'All-Rounder' && p.stats.wickets > 20) },
    { pos: 9, zone: 'BOWLING_ATTACK', label: 'Strike Pace 1', matcher: (p) => p.role === 'Pace' },
    { pos: 10, zone: 'BOWLING_ATTACK', label: 'Death Pace 2', matcher: (p) => p.role === 'Pace' },
    { pos: 11, zone: 'BOWLING_ATTACK', label: 'Spin / Pace 3', matcher: (p) => p.role === 'Spin' || p.role === 'Pace' },
  ];

  const pickedSlots: Array<{ template: (typeof slotTemplates)[number]; item: (typeof entries)[number] | null }> =
    slotTemplates.map((template) => ({
      template,
      item: pickBest(template.matcher),
    }));

  // Second pass: ensure WK is filled if slot 5 missed, else fill empty slots with best remaining domestic/eligible players
  for (const s of pickedSlots) {
    if (!s.item) {
      s.item = pickBest(() => true);
    }
  }

  const slots: PlayingXISlot[] = pickedSlots.map(({ template, item }) => ({
    position: template.pos,
    zone: template.zone,
    expectedLabel: template.label,
    player: item?.player ?? null,
    priceLakhs: item?.entry.acquiredPriceLakhs ?? 0,
    isRetained: item?.entry.isRetained ?? false,
  }));

  const bench = entries
    .filter((item) => !selectedIds.has(item.player.id))
    .map((item) => ({
      player: item.player,
      priceLakhs: item.entry.acquiredPriceLakhs,
      isRetained: item.entry.isRetained,
    }));

  const missingRoles: string[] = [];
  const xiPlayers = slots.map((s) => s.player).filter((p): p is Player => Boolean(p));
  if (!xiPlayers.some((p) => p.role === 'WK')) missingRoles.push('Wicketkeeper');
  if (!xiPlayers.some((p) => p.role === 'Opener')) missingRoles.push('Specialist Opener');
  if (xiPlayers.filter((p) => p.role === 'Pace').length < 2) missingRoles.push('2nd Frontline Pacer');
  if (!xiPlayers.some((p) => p.role === 'Spin')) missingRoles.push('Specialist Spinner');
  if (!xiPlayers.some((p) => p.role === 'Finisher' || p.role === 'All-Rounder')) {
    missingRoles.push('Finisher / All-Rounder');
  }

  return {
    slots,
    bench,
    missingRoles,
    overseasInXI: overseasUsed,
  };
}
