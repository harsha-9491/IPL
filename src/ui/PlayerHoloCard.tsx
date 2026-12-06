'use client';

import React from 'react';
import { motion } from 'framer-motion';
import { Flame, Globe, ShieldCheck, Sparkles, TrendingUp } from 'lucide-react';
import { SET_LABELS } from '@/engine/constants';
import { formatLakhs } from '@/engine/format';
import { assessSquadFit } from '@/engine/squadFit';
import type { AuctionState } from '@/engine/types';
import type { Player } from '@/lib/schemas/player';
import { PlayerPortrait } from './PlayerPortrait';

export function PlayerHoloCard({
  player,
  state,
}: {
  player: Player;
  state: AuctionState;
}) {
  const localTeam = state.localTeamId ? state.franchises[state.localTeamId] : null;
  const squadFit = localTeam ? assessSquadFit(localTeam, player) : null;
  const setInfo = SET_LABELS[state.currentSet] ?? SET_LABELS[player.set];

  const isBowlerHeavy =
    player.role === 'Pace' ||
    player.role === 'Spin' ||
    (player.role === 'All-Rounder' && player.stats.wickets >= 15);

  const tier =
    player.rating >= 88
      ? {
          label: 'ICON TIER',
          border: 'border-amber-400/55 shadow-[0_0_50px_rgba(245,158,11,0.2)]',
          ovrBg: 'from-amber-300 via-amber-400 to-orange-500 text-slate-950',
        }
      : player.rating >= 76
        ? {
            label: 'ELITE TIER',
            border: 'border-sky-400/45 shadow-[0_0_40px_rgba(56,189,248,0.16)]',
            ovrBg: 'from-sky-300 via-cyan-400 to-blue-500 text-slate-950',
          }
        : player.rating >= 64
          ? {
              label: 'PRO TIER',
              border: 'border-emerald-400/40 shadow-[0_0_32px_rgba(16,185,129,0.14)]',
              ovrBg: 'from-emerald-300 to-teal-500 text-slate-950',
            }
          : {
              label: 'BREAKOUT',
              border: 'border-purple-400/40 shadow-[0_0_30px_rgba(168,85,247,0.14)]',
              ovrBg: 'from-purple-400 to-indigo-500 text-white',
            };

  const fitBadgeClasses =
    squadFit?.level === 'high'
      ? 'border-emerald-400/55 bg-emerald-500/20 text-emerald-200'
      : squadFit?.level === 'medium'
        ? 'border-amber-400/45 bg-amber-500/15 text-amber-200'
        : squadFit?.level === 'blocked'
          ? 'border-rose-500/45 bg-rose-500/15 text-rose-200'
          : 'border-slate-500/40 bg-slate-800/80 text-slate-300';

  return (
    <motion.div
      key={`holo-${state.lotNumber}-${player.id}`}
      initial={{ opacity: 0, rotateY: -22, scale: 0.94 }}
      animate={{ opacity: 1, rotateY: 0, scale: 1 }}
      transition={{ type: 'spring', stiffness: 250, damping: 22 }}
      style={{ perspective: 1200 }}
      className={`glass-panel relative overflow-hidden rounded-3xl border-2 p-4 sm:p-5 ${tier.border}`}
    >
      {/* Animated holographic foil sweep */}
      <div className="holo-sheen pointer-events-none absolute inset-0 opacity-75" />

      {/* Broadcast corner brackets */}
      <span className="pointer-events-none absolute left-3 top-3 h-4 w-4 border-l-2 border-t-2 border-amber-400/60" />
      <span className="pointer-events-none absolute right-3 top-3 h-4 w-4 border-r-2 border-t-2 border-amber-400/60" />
      <span className="pointer-events-none absolute bottom-3 left-3 h-4 w-4 border-b-2 border-l-2 border-amber-400/60" />
      <span className="pointer-events-none absolute bottom-3 right-3 h-4 w-4 border-b-2 border-r-2 border-amber-400/60" />

      <div className="relative z-10 flex flex-col gap-3">
        {/* Top Metadata Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-lg border border-amber-400/45 bg-amber-500/15 px-2.5 py-0.5 font-mono text-xs font-extrabold text-amber-300">
              LOT #{state.lotNumber} · SET {state.currentSet} ({setInfo?.code ?? 'IPL'})
            </span>
            <span className="rounded-lg border border-white/15 bg-slate-900/90 px-2.5 py-0.5 text-xs font-bold uppercase tracking-wider text-white">
              {player.role}
            </span>
            <span
              className={`rounded-lg px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider ${
                player.capped
                  ? 'border border-sky-400/35 bg-sky-500/15 text-sky-200'
                  : 'border border-purple-400/35 bg-purple-500/15 text-purple-200'
              }`}
            >
              {player.capped ? 'Capped' : 'Uncapped'}
            </span>
            {player.isOverseas && (
              <span className="inline-flex items-center gap-1 rounded-lg border border-amber-400/50 bg-amber-500/20 px-2 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-amber-200">
                <Globe className="h-3 w-3" />
                OVERSEAS
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <span className="hidden font-mono text-[10px] font-bold tracking-widest text-slate-400 sm:inline">
              {tier.label}
            </span>
            <div
              className={`flex items-center gap-1 rounded-xl bg-gradient-to-br px-3 py-1 shadow-lg ${tier.ovrBg}`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span className="text-[10px] font-extrabold uppercase">OVR</span>
              <span className="font-mono text-base font-black tabular-nums">
                {player.rating}
              </span>
            </div>
          </div>
        </div>

        {/* Hero Identity Row */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
          <PlayerPortrait player={player} size="lg" />

          <div className="min-w-0 flex-1">
            <h2 className="truncate font-display text-3xl font-black uppercase tracking-wide text-white sm:text-4xl">
              {player.name}
            </h2>

            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-300 sm:text-sm">
              <span className="font-semibold text-white">{player.nationality}</span>
              {player.age && <span className="text-slate-400">Age {player.age}</span>}
              {player.battingStyle && (
                <span className="text-slate-300">{player.battingStyle}</span>
              )}
              {player.bowlingStyle && (
                <span className="text-slate-300">• {player.bowlingStyle}</span>
              )}
              {player.previousTeam && (
                <span className="rounded-md border border-sky-400/30 bg-sky-500/15 px-2 py-0.5 font-mono text-[11px] font-bold text-sky-200">
                  Prev: {player.previousTeam}
                </span>
              )}
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span className="rounded-xl border border-white/15 bg-slate-950/80 px-3 py-1 font-mono text-xs font-bold text-slate-200 tabular-nums">
                Base Price:{' '}
                <span className="text-amber-300">{formatLakhs(player.basePriceLakhs)}</span>
              </span>

              {squadFit && (
                <span
                  title={squadFit.detail}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1 text-xs font-bold ${fitBadgeClasses}`}
                >
                  {squadFit.level === 'high' ? (
                    <Flame className="h-3.5 w-3.5" />
                  ) : (
                    <ShieldCheck className="h-3.5 w-3.5" />
                  )}
                  Squad Fit: {squadFit.label}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Career IPL Stats Grid */}
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
          <StatTile label="Matches" value={String(player.stats.matches)} />
          <StatTile label="Runs" value={String(player.stats.runs)} />
          <StatTile
            label="Strike Rate"
            value={player.stats.ballsFaced > 0 ? player.stats.strikeRate.toFixed(1) : '—'}
            highlight={player.stats.strikeRate >= 142 && player.stats.ballsFaced >= 100}
          />
          <StatTile
            label="50s/100s"
            value={`${player.stats.fifties}/${player.stats.hundreds}`}
          />
          <StatTile
            label="Wickets"
            value={String(player.stats.wickets)}
            highlight={isBowlerHeavy && player.stats.wickets >= 40}
          />
          <StatTile
            label="Economy"
            value={player.stats.ballsBowled > 0 ? player.stats.economy.toFixed(2) : '—'}
            highlight={
              player.stats.ballsBowled >= 120 &&
              player.stats.economy > 0 &&
              player.stats.economy <= 8.0
            }
          />
        </div>

        {/* Phase Splits Telemetry Gauges */}
        {player.stats.matches > 0 && (
          <div className="rounded-2xl border border-white/10 bg-slate-950/70 p-3">
            <div className="mb-2 flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <TrendingUp className="h-3.5 w-3.5 text-sky-400" />
                Phase Telemetry (PP / Middle / Death)
              </span>
              <span className="font-mono text-[10px] text-slate-500">
                {player.provenance.phaseSplits}
              </span>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <PhaseBar
                title="PP (1-6)"
                batSr={player.stats.phaseSplits.powerplay.strikeRate}
                batBalls={player.stats.phaseSplits.powerplay.balls}
                bowlEcon={player.stats.phaseSplits.powerplay.economy}
                bowlBalls={player.stats.phaseSplits.powerplay.ballsBowled}
                wickets={player.stats.phaseSplits.powerplay.wickets}
                showBowling={isBowlerHeavy}
                barColor="#F59E0B"
              />
              <PhaseBar
                title="Mid (7-15)"
                batSr={player.stats.phaseSplits.middle.strikeRate}
                batBalls={player.stats.phaseSplits.middle.balls}
                bowlEcon={player.stats.phaseSplits.middle.economy}
                bowlBalls={player.stats.phaseSplits.middle.ballsBowled}
                wickets={player.stats.phaseSplits.middle.wickets}
                showBowling={isBowlerHeavy}
                barColor="#38BDF8"
              />
              <PhaseBar
                title="Death (16-20)"
                batSr={player.stats.phaseSplits.death.strikeRate}
                batBalls={player.stats.phaseSplits.death.balls}
                bowlEcon={player.stats.phaseSplits.death.economy}
                bowlBalls={player.stats.phaseSplits.death.ballsBowled}
                wickets={player.stats.phaseSplits.death.wickets}
                showBowling={isBowlerHeavy}
                barColor="#10B981"
              />
            </div>
          </div>
        )}

        {/* Fit Tags & Auction History */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap gap-1.5">
            {player.fitTags.map((tag) => (
              <span
                key={tag}
                className="rounded-full border border-sky-400/30 bg-sky-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-sky-200"
              >
                {tag}
              </span>
            ))}
          </div>

          {player.auctionHistory.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-400">
              <span className="font-semibold text-slate-300">Past Auctions:</span>
              {player.auctionHistory.slice(-2).map((h, i) => (
                <span
                  key={`${h.year}-${h.team}-${i}`}
                  className="rounded-md border border-white/10 bg-slate-900 px-2 py-0.5 font-mono text-slate-200 tabular-nums"
                >
                  {h.year} {h.team}{' '}
                  {h.priceLakhs > 0 ? formatLakhs(h.priceLakhs, { compact: true }) : 'Unsold'}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
}

function StatTile({
  label,
  value,
  highlight = false,
}: {
  label: string;
  value: string;
  highlight?: boolean;
}) {
  return (
    <div className="rounded-xl border border-white/10 bg-slate-950/75 px-2.5 py-2 text-center shadow-inner">
      <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
        {label}
      </div>
      <div
        className={`mt-0.5 font-mono text-base font-extrabold tabular-nums ${
          highlight ? 'text-amber-300' : 'text-white'
        }`}
      >
        {value}
      </div>
    </div>
  );
}

function PhaseBar({
  title,
  batSr,
  batBalls,
  bowlEcon,
  bowlBalls,
  wickets,
  showBowling,
  barColor,
}: {
  title: string;
  batSr: number;
  batBalls: number;
  bowlEcon: number;
  bowlBalls: number;
  wickets: number;
  showBowling: boolean;
  barColor: string;
}) {
  const isBowl = showBowling && bowlBalls > 0;
  const pct = isBowl
    ? Math.max(15, Math.min(100, Math.round(((12 - Math.min(12, bowlEcon)) / 7) * 100)))
    : batBalls > 0
      ? Math.max(15, Math.min(100, Math.round((batSr / 185) * 100)))
      : 0;

  return (
    <div className="rounded-xl border border-white/10 bg-slate-900/80 px-3 py-2">
      <div className="flex items-center justify-between text-[10px] font-bold text-slate-400">
        <span>{title}</span>
        {isBowl ? (
          <span className="font-mono text-emerald-300 tabular-nums">
            Econ {bowlEcon.toFixed(1)} · {wickets}W
          </span>
        ) : batBalls > 0 ? (
          <span className="font-mono text-amber-300 tabular-nums">
            SR {batSr.toFixed(0)} ({batBalls}b)
          </span>
        ) : (
          <span className="font-mono text-slate-500">—</span>
        )}
      </div>
      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-800">
        <div
          className="h-full rounded-full transition-all duration-500"
          style={{ width: `${pct}%`, backgroundColor: barColor }}
        />
      </div>
    </div>
  );
}
