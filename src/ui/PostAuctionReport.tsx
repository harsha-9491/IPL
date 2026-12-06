'use client';

import React, { useEffect, useState } from 'react';
import {
  Award,
  BarChart3,
  CheckCircle2,
  Crown,
  Download,
  HelpCircle,
  LayoutGrid,
  RotateCcw,
  Sparkles,
  Trophy,
  Vote,
} from 'lucide-react';
import { FRANCHISE_BY_ID } from '@/engine/constants';
import { formatLakhs } from '@/engine/format';
import {
  concludeAuctionWinner,
  generateAllSquadReports,
  GRADING_FORMULA_DOCS,
  type SquadGradeLetter,
} from '@/engine/grader';
import type { AuctionState } from '@/engine/types';
import type { FranchiseId } from '@/lib/schemas/player';
import { useAuction } from '@/store/AuctionContext';
import { PitchVisualizer } from './PitchVisualizer';
import { exportSquadPosterPng } from './squadPosterCanvas';
import { TeamCrest } from './TeamCrest';

const GRADE_STYLE: Record<SquadGradeLetter, string> = {
  S: 'border-amber-400 bg-gradient-to-br from-amber-300 to-orange-500 text-slate-950 shadow-lg shadow-amber-500/30',
  A: 'border-emerald-400 bg-gradient-to-br from-emerald-300 to-teal-500 text-slate-950 shadow-lg shadow-emerald-500/20',
  B: 'border-sky-400 bg-sky-500/20 text-sky-200',
  C: 'border-slate-500 bg-slate-800 text-slate-300',
};

export function PostAuctionReport({ state }: { state: AuctionState }) {
  const { dispatch, displayName, leaveRoom } = useAuction();
  const reports = generateAllSquadReports(state);
  const verdict = concludeAuctionWinner(reports);
  const [selectedTeamId, setSelectedTeamId] = useState<FranchiseId>(
    state.localTeamId ?? reports[0]?.teamId ?? 'CSK',
  );
  const [showFormula, setShowFormula] = useState(false);
  const [showPitch, setShowPitch] = useState(false);

  const voterKey = state.localTeamId ?? displayName;
  const userVote = state.votes[voterKey];

  useEffect(() => {
    if (Object.keys(state.votes).length > 0 || reports.length < 3) return;
    const top1 = reports[0]!.teamId;
    const top2 = reports[1]!.teamId;
    const top3 = reports[2]!.teamId;
    dispatch({ type: 'VOTE_BEST_SQUAD', voterId: 'ai-panel-1', teamId: top1 });
    dispatch({ type: 'VOTE_BEST_SQUAD', voterId: 'ai-panel-2', teamId: top1 });
    dispatch({ type: 'VOTE_BEST_SQUAD', voterId: 'ai-panel-3', teamId: top2 });
    dispatch({ type: 'VOTE_BEST_SQUAD', voterId: 'ai-panel-4', teamId: top3 });
  }, [reports, state.votes, dispatch]);

  const voteCounts: Partial<Record<FranchiseId, number>> = {};
  for (const votedTeam of Object.values(state.votes)) {
    voteCounts[votedTeam] = (voteCounts[votedTeam] ?? 0) + 1;
  }
  const totalVotes = Object.keys(state.votes).length;

  const selectedReport =
    reports.find((r) => r.teamId === selectedTeamId) ?? reports[0]!;
  const podium = reports.slice(0, 3);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      {/* Official Auction Winner Verdict Banner */}
      {verdict && (
        <section className="glass-panel-gold relative mb-6 overflow-hidden rounded-3xl p-6 sm:p-8">
          <div className="holo-sheen pointer-events-none absolute inset-0 opacity-35" />

          <div className="relative z-10 flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
            <div className="flex items-start gap-4">
              <TeamCrest teamId={verdict.winner.teamId} size="lg" />
              <div>
                <div className="inline-flex items-center gap-2 rounded-full border border-amber-400/50 bg-amber-500/20 px-3 py-1 text-xs font-extrabold uppercase tracking-widest text-amber-300">
                  <Crown className="h-3.5 w-3.5" />
                  Official Auction Winner Verdict
                </div>
                <h1 className="mt-2 font-display text-3xl font-black uppercase tracking-wide text-white sm:text-5xl">
                  {verdict.headline}
                </h1>
                <p className="mt-1 text-sm text-slate-200">
                  Evaluated across <strong>all players &amp; career stats</strong> in every squad (
                  {state.soldLedger.length} auction signings + retained core) • Grade{' '}
                  <strong className="text-amber-300">{verdict.winner.grade}</strong> (
                  <span className="font-mono">{verdict.winner.overallScore}/100</span>
                  {verdict.runnerUp && (
                    <span>
                      , +{verdict.marginPoints} pts ahead of {verdict.runnerUp.teamId}
                    </span>
                  )}
                  )
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => setShowFormula((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-slate-900 px-3.5 py-2.5 text-xs font-bold text-slate-200 transition hover:border-amber-400/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
              >
                <HelpCircle className="h-4 w-4 text-amber-400" />
                Scoring Formula
              </button>

              <button
                type="button"
                onClick={() => setShowPitch((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-sky-400/40 bg-sky-500/15 px-3.5 py-2.5 text-xs font-bold text-sky-200 transition hover:bg-sky-500/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
              >
                <LayoutGrid className="h-4 w-4" />
                {showPitch ? 'Hide Pitch XI' : 'Inspect Pitch XI'}
              </button>

              <button
                type="button"
                onClick={() => exportSquadPosterPng(state, selectedTeamId, selectedReport)}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-300 via-amber-400 to-orange-500 px-4 py-2.5 font-display text-sm font-extrabold uppercase tracking-wider text-slate-950 shadow-lg shadow-amber-500/25 transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
              >
                <Download className="h-4 w-4" />
                Download {selectedTeamId} Poster (PNG)
              </button>

              <button
                type="button"
                onClick={leaveRoom}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-slate-800 px-3.5 py-2.5 text-xs font-bold text-slate-200 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
              >
                <RotateCcw className="h-4 w-4" />
                New Auction
              </button>
            </div>
          </div>

          {/* Why They Won — Full Squad Stats Reasons */}
          <div className="relative z-10 mt-5 grid grid-cols-1 gap-2.5 md:grid-cols-2">
            {verdict.reasons.map((reason, i) => (
              <div
                key={i}
                className="flex items-start gap-2.5 rounded-2xl border border-white/10 bg-slate-950/75 px-3.5 py-2.5 text-xs text-slate-200"
              >
                <Sparkles className="mt-0.5 h-4 w-4 flex-shrink-0 text-amber-400" />
                <span>{reason}</span>
              </div>
            ))}
          </div>

          {/* Top 3 Championship Podium */}
          <div className="relative z-10 mt-6 grid grid-cols-1 gap-3 md:grid-cols-3">
            {podium.map((p, idx) => {
              const rankBadge =
                idx === 0
                  ? 'border-amber-400/60 bg-amber-500/15'
                  : idx === 1
                    ? 'border-slate-300/40 bg-slate-800/70'
                    : 'border-orange-500/40 bg-orange-950/35';
              return (
                <div
                  key={p.teamId}
                  onClick={() => setSelectedTeamId(p.teamId)}
                  className={`cursor-pointer rounded-2xl border p-4 transition hover:brightness-110 ${rankBadge}`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <TeamCrest teamId={p.teamId} size="md" />
                      <div>
                        <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-300">
                          {idx === 0 ? (
                            <Trophy className="h-3.5 w-3.5" />
                          ) : null}
                          Rank #{idx + 1}
                        </div>
                        <div className="font-display text-lg font-extrabold text-white">
                          {p.teamName}
                        </div>
                      </div>
                    </div>
                    <div
                      className={`flex h-10 w-10 items-center justify-center rounded-xl border font-display text-xl font-black ${GRADE_STYLE[p.grade]}`}
                    >
                      {p.grade}
                    </div>
                  </div>
                  <div className="mt-2 flex items-center justify-between font-mono text-xs text-slate-300 tabular-nums">
                    <span>
                      Overall {p.overallScore}/100 · Stats {p.squadStatsScore}
                    </span>
                    <span className="text-amber-300">
                      {formatLakhs(p.purseRemainingLakhs, { compact: true })} left
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          {showFormula && (
            <div className="relative z-10 mt-5 grid grid-cols-1 gap-3 rounded-2xl border border-amber-400/25 bg-slate-950/85 p-4 text-xs text-slate-300 md:grid-cols-2">
              <div>
                <strong className="text-amber-300">Full-Squad Player Stats (30%):</strong>{' '}
                {GRADING_FORMULA_DOCS.squadStatsScore}
              </div>
              <div>
                <strong className="text-sky-300">Batting Firepower (25%):</strong>{' '}
                {GRADING_FORMULA_DOCS.battingFirepower}
              </div>
              <div>
                <strong className="text-emerald-300">Bowling Balance (20%):</strong>{' '}
                {GRADING_FORMULA_DOCS.bowlingBalance}
              </div>
              <div>
                <strong className="text-purple-300">Depth &amp; Purse (25%):</strong>{' '}
                {GRADING_FORMULA_DOCS.benchDepth} {GRADING_FORMULA_DOCS.purseEfficiency} (
                {GRADING_FORMULA_DOCS.gradeBands})
              </div>
            </div>
          )}
        </section>
      )}

      {showPitch && (
        <div className="mb-6">
          <PitchVisualizer
            state={state}
            selectedTeamId={selectedTeamId}
            onSelectTeam={setSelectedTeamId}
          />
        </div>
      )}

      {/* Full-Squad Statistical Comparison Table (All Players in Every Team) */}
      <section className="glass-panel mb-6 overflow-hidden rounded-3xl p-5 sm:p-6">
        <div className="mb-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BarChart3 className="h-5 w-5 text-amber-400" />
            <h2 className="font-display text-xl font-bold uppercase tracking-wider text-white">
              Full-Squad Career Stats Comparison (All 10 Franchises)
            </h2>
          </div>
          <span className="text-xs text-slate-400">XI + Bench combined</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] text-left font-mono text-xs tabular-nums">
            <thead>
              <tr className="border-b border-white/10 text-[11px] uppercase tracking-wider text-slate-400">
                <th className="py-2.5 pr-3">Rank</th>
                <th className="py-2.5 pr-3">Franchise</th>
                <th className="py-2.5 pr-3">Grade</th>
                <th className="py-2.5 pr-3">Overall</th>
                <th className="py-2.5 pr-3">Stats Idx</th>
                <th className="py-2.5 pr-3">Total Runs</th>
                <th className="py-2.5 pr-3">Team SR</th>
                <th className="py-2.5 pr-3">Total Wkts</th>
                <th className="py-2.5 pr-3">Team Econ</th>
                <th className="py-2.5 pr-3">Avg OVR</th>
                <th className="py-2.5 pr-3">Squad</th>
                <th className="py-2.5">Purse Left</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {reports.map((rep, idx) => (
                <tr
                  key={rep.teamId}
                  onClick={() => setSelectedTeamId(rep.teamId)}
                  className={`cursor-pointer transition hover:bg-white/5 ${
                    idx === 0 ? 'bg-amber-500/10' : ''
                  }`}
                >
                  <td className="py-2.5 pr-3 font-bold text-amber-300">#{idx + 1}</td>
                  <td className="py-2.5 pr-3 font-sans font-bold text-white">
                    <span className="inline-flex items-center gap-2">
                      <TeamCrest teamId={rep.teamId} size="xs" />
                      {rep.teamId}
                    </span>
                  </td>
                  <td className="py-2.5 pr-3 font-bold text-white">{rep.grade}</td>
                  <td className="py-2.5 pr-3 font-extrabold text-amber-300">{rep.overallScore}</td>
                  <td className="py-2.5 pr-3 text-sky-300">{rep.squadStatsScore}</td>
                  <td className="py-2.5 pr-3 text-white">
                    {rep.aggregateStats.totalRuns.toLocaleString()}
                  </td>
                  <td className="py-2.5 pr-3 text-slate-200">
                    {rep.aggregateStats.weightedStrikeRate}
                  </td>
                  <td className="py-2.5 pr-3 text-white">{rep.aggregateStats.totalWickets}</td>
                  <td className="py-2.5 pr-3 text-emerald-300">
                    {rep.aggregateStats.weightedEconomy}
                  </td>
                  <td className="py-2.5 pr-3 text-slate-200">
                    {rep.aggregateStats.avgPlayerRating}
                  </td>
                  <td className="py-2.5 pr-3 text-slate-300">{rep.squadCount}/25</td>
                  <td className="py-2.5 text-amber-300">
                    {formatLakhs(rep.purseRemainingLakhs, { compact: true })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 10 Franchise Report Cards + Vote Best Squad Poll */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {reports.map((rep, idx) => {
          const meta = FRANCHISE_BY_ID[rep.teamId];
          const votes = voteCounts[rep.teamId] ?? 0;
          const votePct = totalVotes > 0 ? Math.round((votes / totalVotes) * 100) : 0;
          const isVoted = userVote === rep.teamId;
          const isSelected = selectedTeamId === rep.teamId;

          return (
            <div
              key={rep.teamId}
              onClick={() => setSelectedTeamId(rep.teamId)}
              className={`glass-panel cursor-pointer rounded-2xl p-5 transition ${
                isSelected ? 'border-amber-400/60 ring-1 ring-amber-400/40' : 'hover:border-white/25'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <TeamCrest teamId={rep.teamId} size="md" />
                  <div
                    className={`flex h-11 w-11 items-center justify-center rounded-xl border font-display text-2xl font-black ${GRADE_STYLE[rep.grade]}`}
                  >
                    {rep.grade}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-slate-400">
                        #{idx + 1}
                      </span>
                      <h2 className="font-display text-xl font-bold text-white">
                        {rep.teamName}
                      </h2>
                      {state.localTeamId === rep.teamId && (
                        <span className="rounded bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                          YOUR SQUAD
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-xs text-slate-400 tabular-nums">
                      <span>
                        Score <strong className="text-white">{rep.overallScore}/100</strong>
                      </span>
                      <span>•</span>
                      <span>Squad {rep.squadCount}/25</span>
                      <span>•</span>
                      <span>OS {rep.overseasCount}/8</span>
                      <span>•</span>
                      <span className="whitespace-nowrap">
                        Purse{' '}
                        <strong className="text-amber-300">
                          {formatLakhs(rep.purseRemainingLakhs, { compact: true })}
                        </strong>
                      </span>
                    </div>
                  </div>
                </div>

                {/* Vote Best Squad Button */}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    dispatch({
                      type: 'VOTE_BEST_SQUAD',
                      voterId: voterKey,
                      teamId: rep.teamId,
                    });
                  }}
                  className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border px-3 py-1.5 text-xs font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                    isVoted
                      ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                      : 'border-white/15 bg-slate-900 text-slate-300 hover:border-amber-400/50 hover:text-amber-300'
                  }`}
                >
                  {isVoted ? (
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  ) : (
                    <Vote className="h-3.5 w-3.5" />
                  )}
                  <span>
                    Vote ({votes} · {votePct}%)
                  </span>
                </button>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
                <ScoreBar label="Team Stats" value={rep.squadStatsScore} color="#F59E0B" />
                <ScoreBar label="Batting" value={rep.battingFirepower} color={meta.primaryColor} />
                <ScoreBar label="Bowling" value={rep.bowlingBalance} color="#38BDF8" />
                <ScoreBar label="Bench" value={rep.benchDepth} color="#A78BFA" />
                <ScoreBar label="Purse Eff." value={rep.purseEfficiency} color="#10B981" />
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3 text-xs">
                <div className="flex flex-wrap gap-3 text-slate-300">
                  <span className="font-mono text-[11px] text-slate-300">
                    {rep.aggregateStats.totalRuns.toLocaleString()} Runs ·{' '}
                    {rep.aggregateStats.totalWickets} Wkts · PP {rep.aggregateStats.powerplayRating} ·
                    Death {rep.aggregateStats.deathRating}
                  </span>
                  {rep.topBuy && (
                    <span>
                      <Award className="mr-1 inline h-3.5 w-3.5 text-amber-400" />
                      Top Star: <strong>{rep.topBuy.player.shortName}</strong> (
                      <span className="font-mono text-amber-300">
                        {formatLakhs(rep.topBuy.priceLakhs, { compact: true })}
                      </span>
                      )
                    </span>
                  )}
                </div>

                {rep.missingRoles.length > 0 && (
                  <span className="text-[11px] text-amber-300">
                    Gaps: {rep.missingRoles.join(', ')}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function ScoreBar({
  label,
  value,
  color,
}: {
  label: string;
  value: number;
  color: string;
}) {
  return (
    <div className="rounded-xl border border-white/10 bg-slate-950/60 p-2.5">
      <div className="flex items-center justify-between text-[11px]">
        <span className="text-slate-400">{label}</span>
        <span className="font-mono font-bold text-white tabular-nums">{value}</span>
      </div>
      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-800">
        <div
          className="h-full rounded-full"
          style={{ width: `${value}%`, backgroundColor: color }}
        />
      </div>
    </div>
  );
}
