import type { FranchiseId, Player } from '@/lib/schemas/player';
import { MIN_SQUAD_SIZE } from './constants';
import { buildPlayingXI } from './squadFit';
import type { AuctionState, FranchiseState } from './types';

export type SquadGradeLetter = 'S' | 'A' | 'B' | 'C';

export interface SquadAggregateStats {
  totalMatches: number;
  totalRuns: number;
  totalWickets: number;
  weightedStrikeRate: number;
  weightedEconomy: number;
  avgPlayerRating: number;
  powerplayRating: number;
  deathRating: number;
}

export interface SquadReportCard {
  teamId: FranchiseId;
  teamName: string;
  grade: SquadGradeLetter;
  overallScore: number;
  squadStatsScore: number;
  battingFirepower: number;
  bowlingBalance: number;
  benchDepth: number;
  purseEfficiency: number;
  aggregateStats: SquadAggregateStats;
  squadCount: number;
  overseasCount: number;
  purseRemainingLakhs: number;
  topBuy: { player: Player; priceLakhs: number } | null;
  bestSteal: { player: Player; priceLakhs: number; surplusLakhs: number } | null;
  missingRoles: string[];
}

export interface AuctionWinnerVerdict {
  winner: SquadReportCard;
  runnerUp: SquadReportCard | null;
  marginPoints: number;
  headline: string;
  reasons: string[];
}

export const GRADING_FORMULA_DOCS = {
  squadStatsScore:
    '30% weight: Aggregates ALL players in the roster (XI + Bench) — total IPL runs, wickets, ball-weighted Strike Rate, ball-weighted Economy, average OVR rating, and Powerplay/Death phase dominance.',
  battingFirepower:
    '25% weight: Top-7 batting XI average rating + strike-rate bonus (SR > 140) + presence of Opener, WK, and Finisher.',
  bowlingBalance:
    '20% weight: Top-5 bowlers/all-rounders rating + pace/spin diversity (at least 2 Pace + 1 Spin) + death-over economy bonus.',
  benchDepth:
    '15% weight: Squad completeness toward 18–25 players plus average rating of non-XI bench backups.',
  purseEfficiency:
    '10% weight: Average valuation-to-price surplus across auction buys plus smart reserve management.',
  gradeBands: 'S: 84+, A: 72–83, B: 58–71, C: <58',
} as const;

function clamp100(val: number): number {
  return Math.max(0, Math.min(100, Math.round(val)));
}

export function gradeToLetter(score: number): SquadGradeLetter {
  if (score >= 84) return 'S';
  if (score >= 72) return 'A';
  if (score >= 58) return 'B';
  return 'C';
}

function computeAggregateSquadStats(players: Player[]): {
  aggregateStats: SquadAggregateStats;
  squadStatsScore: number;
} {
  if (players.length === 0) {
    return {
      aggregateStats: {
        totalMatches: 0,
        totalRuns: 0,
        totalWickets: 0,
        weightedStrikeRate: 0,
        weightedEconomy: 0,
        avgPlayerRating: 0,
        powerplayRating: 0,
        deathRating: 0,
      },
      squadStatsScore: 0,
    };
  }

  let totalMatches = 0;
  let totalRuns = 0;
  let totalBatBalls = 0;
  let totalWickets = 0;
  let totalBowlBalls = 0;
  let totalRunsConceded = 0;
  let ratingSum = 0;

  let ppBatRuns = 0;
  let ppBatBalls = 0;
  let ppBowlRuns = 0;
  let ppBowlBalls = 0;
  let deathBatRuns = 0;
  let deathBatBalls = 0;
  let deathBowlRuns = 0;
  let deathBowlBalls = 0;

  for (const p of players) {
    totalMatches += p.stats.matches;
    totalRuns += p.stats.runs;
    totalBatBalls += p.stats.ballsFaced;
    totalWickets += p.stats.wickets;
    totalBowlBalls += p.stats.ballsBowled;
    totalRunsConceded += p.stats.runsConceded;
    ratingSum += p.rating;

    ppBatRuns += p.stats.phaseSplits.powerplay.runs;
    ppBatBalls += p.stats.phaseSplits.powerplay.balls;
    ppBowlRuns += p.stats.phaseSplits.powerplay.runsConceded;
    ppBowlBalls += p.stats.phaseSplits.powerplay.ballsBowled;

    deathBatRuns += p.stats.phaseSplits.death.runs;
    deathBatBalls += p.stats.phaseSplits.death.balls;
    deathBowlRuns += p.stats.phaseSplits.death.runsConceded;
    deathBowlBalls += p.stats.phaseSplits.death.ballsBowled;
  }

  const weightedStrikeRate =
    totalBatBalls > 0 ? Number(((totalRuns / totalBatBalls) * 100).toFixed(1)) : 0;
  const weightedEconomy =
    totalBowlBalls > 0 ? Number((totalRunsConceded / (totalBowlBalls / 6)).toFixed(2)) : 0;
  const avgPlayerRating = Number((ratingSum / players.length).toFixed(1));

  const ppSr = ppBatBalls > 0 ? (ppBatRuns / ppBatBalls) * 100 : 120;
  const ppEcon = ppBowlBalls > 0 ? ppBowlRuns / (ppBowlBalls / 6) : 8.5;
  const powerplayRating = clamp100(
    Math.min(55, (ppSr / 155) * 52) + Math.min(45, ((11 - Math.min(11, ppEcon)) / 4.5) * 45),
  );

  const deathSr = deathBatBalls > 0 ? (deathBatRuns / deathBatBalls) * 100 : 135;
  const deathEcon = deathBowlBalls > 0 ? deathBowlRuns / (deathBowlBalls / 6) : 9.8;
  const deathRating = clamp100(
    Math.min(55, (deathSr / 175) * 52) + Math.min(45, ((12 - Math.min(12, deathEcon)) / 4.5) * 45),
  );

  // Full-team career stats score combining rating, volume, efficiency, and phases
  const volumeScore = Math.min(24, (totalRuns / 16000) * 12 + (totalWickets / 450) * 12);
  const srScore = weightedStrikeRate > 0 ? Math.min(20, (weightedStrikeRate / 145) * 18) : 8;
  const econScore =
    weightedEconomy > 0
      ? Math.max(4, Math.min(20, ((10.5 - Math.min(10.5, weightedEconomy)) / 3.2) * 20))
      : 8;
  const ratingComponent = (avgPlayerRating / 100) * 24;
  const phaseComponent = ((powerplayRating + deathRating) / 200) * 12;

  const squadStatsScore = clamp100(
    volumeScore + srScore + econScore + ratingComponent + phaseComponent,
  );

  return {
    aggregateStats: {
      totalMatches,
      totalRuns,
      totalWickets,
      weightedStrikeRate,
      weightedEconomy,
      avgPlayerRating,
      powerplayRating,
      deathRating,
    },
    squadStatsScore,
  };
}

export function evaluateFranchiseSquad(
  team: FranchiseState,
  playersById: Record<string, Player>,
): SquadReportCard {
  const allSquadPlayers = team.roster
    .map((r) => playersById[r.playerId])
    .filter((p): p is Player => Boolean(p));

  const { aggregateStats, squadStatsScore } = computeAggregateSquadStats(allSquadPlayers);

  const xi = buildPlayingXI(team, playersById);
  const xiPlayers = xi.slots.map((s) => s.player).filter((p): p is Player => Boolean(p));

  // 1. Batting Firepower (0-100)
  const batters = xiPlayers.filter(
    (p) =>
      p.role === 'Opener' ||
      p.role === 'Middle Order' ||
      p.role === 'Finisher' ||
      p.role === 'WK' ||
      p.role === 'All-Rounder',
  );
  const topBatRatings = batters
    .slice(0, 7)
    .map((p) => p.rating + (p.stats.strikeRate >= 142 && p.stats.ballsFaced >= 100 ? 6 : 0));
  const avgBatRating =
    topBatRatings.length > 0
      ? topBatRatings.reduce((a, b) => a + b, 0) / topBatRatings.length
      : 45;
  const batCoverageBonus =
    (xiPlayers.some((p) => p.role === 'Opener') ? 4 : -6) +
    (xiPlayers.some((p) => p.role === 'WK') ? 4 : -8) +
    (xiPlayers.some((p) => p.role === 'Finisher' || p.role === 'All-Rounder') ? 4 : -4);
  const battingFirepower = clamp100(avgBatRating + batCoverageBonus);

  // 2. Bowling Balance (0-100)
  const bowlers = xiPlayers.filter(
    (p) =>
      p.role === 'Pace' ||
      p.role === 'Spin' ||
      (p.role === 'All-Rounder' && p.stats.ballsBowled >= 120),
  );
  const topBowlRatings = bowlers
    .slice(0, 5)
    .map((p) => p.rating + (p.stats.economy > 0 && p.stats.economy <= 8.1 ? 6 : 0));
  const avgBowlRating =
    topBowlRatings.length > 0
      ? topBowlRatings.reduce((a, b) => a + b, 0) / topBowlRatings.length
      : 42;
  const paceCount = xiPlayers.filter((p) => p.role === 'Pace').length;
  const spinCount = xiPlayers.filter((p) => p.role === 'Spin').length;
  const bowlCoverageBonus =
    (paceCount >= 2 ? 5 : -8) +
    (spinCount >= 1 ? 5 : -8) +
    (bowlers.length >= 5 ? 4 : -6);
  const bowlingBalance = clamp100(avgBowlRating + bowlCoverageBonus);

  // 3. Bench Depth (0-100)
  const sizeRatio = Math.min(1, team.roster.length / MIN_SQUAD_SIZE);
  const benchAvg =
    xi.bench.length > 0
      ? xi.bench.reduce((s, b) => s + b.player.rating, 0) / xi.bench.length
      : 48;
  const benchDepth = clamp100(sizeRatio * 60 + (benchAvg / 100) * 40);

  // 4. Purse Efficiency (0-100)
  const auctionBuys = team.roster
    .filter((r) => !r.isRetained)
    .map((r) => ({ entry: r, player: playersById[r.playerId] }))
    .filter((x): x is { entry: (typeof team.roster)[number]; player: Player } => Boolean(x.player));

  let efficiencySum = 0;
  for (const buy of auctionBuys) {
    const val = buy.player.aiValuationLakhs;
    const paid = buy.entry.acquiredPriceLakhs;
    const ratio = paid > 0 ? Math.min(1.6, val / paid) : 1;
    efficiencySum += ratio;
  }
  const avgSurplusRatio = auctionBuys.length > 0 ? efficiencySum / auctionBuys.length : 1.0;
  const spentRatio =
    team.initialPurseLakhs > 0
      ? (team.initialPurseLakhs - team.purseLakhs) / team.initialPurseLakhs
      : 1;
  const purseEfficiency = clamp100(avgSurplusRatio * 58 + spentRatio * 34);

  const overallScore = clamp100(
    squadStatsScore * 0.3 +
      battingFirepower * 0.25 +
      bowlingBalance * 0.2 +
      benchDepth * 0.15 +
      purseEfficiency * 0.1,
  );

  // Top buy & Best steal (fallback to retained star if no auction buys yet)
  const sortedByPrice = [...team.roster]
    .map((r) => ({ entry: r, player: playersById[r.playerId] }))
    .filter((x): x is { entry: (typeof team.roster)[number]; player: Player } => Boolean(x.player))
    .sort((a, b) => b.entry.acquiredPriceLakhs - a.entry.acquiredPriceLakhs);

  const topBuy = sortedByPrice[0]
    ? { player: sortedByPrice[0].player, priceLakhs: sortedByPrice[0].entry.acquiredPriceLakhs }
    : null;

  const sortedBySurplus = [...auctionBuys]
    .map((b) => ({
      player: b.player,
      priceLakhs: b.entry.acquiredPriceLakhs,
      surplusLakhs: b.player.aiValuationLakhs - b.entry.acquiredPriceLakhs,
    }))
    .sort((a, b) => b.surplusLakhs - a.surplusLakhs);
  const bestSteal = sortedBySurplus[0] ?? null;

  return {
    teamId: team.id,
    teamName: team.name,
    grade: gradeToLetter(overallScore),
    overallScore,
    squadStatsScore,
    battingFirepower,
    bowlingBalance,
    benchDepth,
    purseEfficiency,
    aggregateStats,
    squadCount: team.roster.length,
    overseasCount: team.overseasCount,
    purseRemainingLakhs: team.purseLakhs,
    topBuy,
    bestSteal,
    missingRoles: xi.missingRoles,
  };
}

export function generateAllSquadReports(state: AuctionState): SquadReportCard[] {
  return Object.values(state.franchises)
    .map((team) => evaluateFranchiseSquad(team, state.playersById))
    .sort((a, b) => {
      if (b.overallScore !== a.overallScore) return b.overallScore - a.overallScore;
      if (b.squadStatsScore !== a.squadStatsScore) return b.squadStatsScore - a.squadStatsScore;
      const aImpact = a.aggregateStats.totalRuns + a.aggregateStats.totalWickets * 20;
      const bImpact = b.aggregateStats.totalRuns + b.aggregateStats.totalWickets * 20;
      return bImpact - aImpact;
    });
}

export function concludeAuctionWinner(reports: SquadReportCard[]): AuctionWinnerVerdict | null {
  const winner = reports[0];
  if (!winner) return null;
  const runnerUp = reports[1] ?? null;
  const marginPoints = runnerUp ? winner.overallScore - runnerUp.overallScore : winner.overallScore;

  const reasons: string[] = [
    `Full-Squad Output: ${winner.aggregateStats.totalRuns.toLocaleString()} IPL runs (SR ${winner.aggregateStats.weightedStrikeRate}) & ${winner.aggregateStats.totalWickets} wickets (Econ ${winner.aggregateStats.weightedEconomy}) across all ${winner.squadCount} players.`,
    `Squad Stats & Phase Index: ${winner.squadStatsScore}/100 (Avg Player OVR ${winner.aggregateStats.avgPlayerRating}, Powerplay ${winner.aggregateStats.powerplayRating}/100, Death ${winner.aggregateStats.deathRating}/100).`,
    `Playing XI Structure: Batting Firepower ${winner.battingFirepower}/100 & Bowling Balance ${winner.bowlingBalance}/100${winner.missingRoles.length === 0 ? ' with all core roles covered.' : '.'}`,
    `Depth & Value: Bench Depth ${winner.benchDepth}/100 & Purse Efficiency ${winner.purseEfficiency}/100.`,
  ];

  return {
    winner,
    runnerUp,
    marginPoints,
    headline: `${winner.teamName} Win the Auction`,
    reasons,
  };
}
