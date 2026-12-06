'use client';

import React from 'react';
import { AlertTriangle, Globe, ShieldCheck, Users } from 'lucide-react';
import { FRANCHISE_BY_ID, FRANCHISE_CONFIGS } from '@/engine/constants';
import { formatLakhs } from '@/engine/format';
import { buildPlayingXI, type PlayingXISlot } from '@/engine/squadFit';
import type { AuctionState } from '@/engine/types';
import type { FranchiseId } from '@/lib/schemas/player';
import { TeamCrest } from './TeamCrest';

export function PitchVisualizer({
  state,
  selectedTeamId,
  onSelectTeam,
}: {
  state: AuctionState;
  selectedTeamId: FranchiseId;
  onSelectTeam: (teamId: FranchiseId) => void;
}) {
  const team = state.franchises[selectedTeamId];
  const meta = FRANCHISE_BY_ID[selectedTeamId];
  const projection = buildPlayingXI(team, state.playersById);

  const topOrder = projection.slots.filter((s) => s.zone === 'TOP_ORDER');
  const middleFinisher = projection.slots.filter((s) => s.zone === 'MIDDLE_FINISHER');
  const bowlingAttack = projection.slots.filter((s) => s.zone === 'BOWLING_ATTACK');

  return (
    <div className="glass-panel rounded-3xl p-4 sm:p-6">
      {/* Team Selector Header */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <TeamCrest teamId={selectedTeamId} size="lg" />
          <div>
            <h3 className="font-display text-xl font-extrabold uppercase tracking-wider text-white">
              Playing XI Pitch Visualizer — {meta.name}
            </h3>
            <p className="text-xs text-slate-400">
              Projected XI (max 4 overseas) • {projection.overseasInXI}/4 OS in XI •{' '}
              {team.roster.length}/25 Total Squad
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-1">
          {FRANCHISE_CONFIGS.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => onSelectTeam(f.id)}
              className={`rounded-lg px-2.5 py-1 font-display text-xs font-bold tracking-wider transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                selectedTeamId === f.id
                  ? 'bg-amber-500 text-slate-950 shadow-lg shadow-amber-500/20'
                  : 'border border-white/10 bg-slate-900/80 text-slate-300 hover:border-white/25 hover:text-white'
              }`}
            >
              {f.shortName}
            </button>
          ))}
        </div>
      </div>

      {/* Live Missing Roles Alert */}
      {projection.missingRoles.length > 0 ? (
        <div className="mb-4 flex flex-wrap items-center gap-2 rounded-2xl border border-amber-500/35 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-200">
          <AlertTriangle className="h-4 w-4 flex-shrink-0 text-amber-400" />
          <span className="font-bold uppercase tracking-wider">Missing Roles:</span>
          {projection.missingRoles.map((role) => (
            <span
              key={role}
              className="rounded-full border border-amber-400/40 bg-amber-500/20 px-2.5 py-0.5 font-semibold"
            >
              {role}
            </span>
          ))}
        </div>
      ) : (
        <div className="mb-4 flex items-center gap-2 rounded-2xl border border-emerald-500/35 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-200">
          <ShieldCheck className="h-4 w-4 text-emerald-400" />
          <span className="font-semibold">
            Balanced Playing XI Complete — all primary batting, WK, pace, and spin roles covered!
          </span>
        </div>
      )}

      {/* Overhead Cricket Stadium Oval + 22-Yard Pitch Strip */}
      <div className="relative overflow-hidden rounded-[28px] border-2 border-emerald-400/30 bg-[radial-gradient(ellipse_at_center,_rgba(16,185,129,0.22)_0%,_rgba(6,78,59,0.34)_52%,_rgba(5,9,20,0.96)_100%)] p-5 shadow-inner sm:p-7">
        {/* Boundary Rope & 30-yard Inner Circle */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-3 rounded-[999px] border border-dashed border-white/15"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-1/2 h-[72%] w-[62%] -translate-x-1/2 -translate-y-1/2 rounded-[999px] border border-dashed border-emerald-300/20"
        />

        {/* Center 22-Yard Pitch Strip */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-6 left-1/2 w-28 -translate-x-1/2 rounded-xl border border-amber-200/20 bg-gradient-to-b from-amber-900/25 via-amber-800/20 to-amber-900/25"
        >
          <div className="absolute inset-x-3 top-10 h-px bg-white/35" />
          <div className="absolute inset-x-3 bottom-10 h-px bg-white/35" />
          <div className="absolute left-1/2 top-10 h-3 w-px -translate-x-1/2 bg-white/40" />
          <div className="absolute bottom-10 left-1/2 h-3 w-px -translate-x-1/2 bg-white/40" />
        </div>

        <div className="relative z-10 space-y-6">
          <PitchZone title="Top Order (1 – 3)" slots={topOrder} accentColor={meta.primaryColor} />
          <PitchZone
            title="Middle Order & Finishers (4 – 7)"
            slots={middleFinisher}
            accentColor={meta.primaryColor}
          />
          <PitchZone
            title="Bowling Attack (8 – 11)"
            slots={bowlingAttack}
            accentColor={meta.primaryColor}
          />
        </div>
      </div>

      {/* Squad Bench */}
      <div className="mt-5">
        <div className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-400">
          <Users className="h-3.5 w-3.5 text-sky-400" />
          Bench &amp; Squad Depth ({projection.bench.length})
        </div>
        {projection.bench.length === 0 ? (
          <p className="text-xs text-slate-500">No bench backups signed yet.</p>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {projection.bench.map((b) => (
              <span
                key={b.player.id}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-slate-900/90 px-2.5 py-1 text-xs text-slate-200"
              >
                <span className="font-semibold">{b.player.shortName}</span>
                <span className="text-[10px] text-slate-400">{b.player.role}</span>
                {b.player.isOverseas && <Globe className="h-3 w-3 text-amber-400" />}
                <span className="font-mono text-[10px] text-amber-300 tabular-nums">
                  {formatLakhs(b.priceLakhs, { compact: true })}
                </span>
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function PitchZone({
  title,
  slots,
  accentColor,
}: {
  title: string;
  slots: PlayingXISlot[];
  accentColor: string;
}) {
  return (
    <div>
      <div className="mb-2.5 text-center font-display text-xs font-extrabold uppercase tracking-[0.22em] text-emerald-200">
        {title}
      </div>
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
        {slots.map((slot) => (
          <div
            key={slot.position}
            className={`flex items-center gap-3 rounded-2xl border p-3 backdrop-blur-md transition ${
              slot.player
                ? 'border-white/20 bg-slate-950/85 shadow-lg hover:border-amber-400/50'
                : 'border-dashed border-amber-400/40 bg-slate-950/50'
            }`}
          >
            <div
              style={
                slot.player
                  ? {
                      borderColor: accentColor,
                      boxShadow: `0 0 14px ${accentColor}44`,
                    }
                  : undefined
              }
              className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full border-2 border-slate-700 bg-slate-900 font-display text-xs font-extrabold text-white"
            >
              {slot.player ? slot.player.initials : `#${slot.position}`}
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-1">
                <span className="truncate text-xs font-bold text-white">
                  {slot.player ? slot.player.shortName : `Vacant: ${slot.expectedLabel}`}
                </span>
                {slot.player?.isOverseas && (
                  <Globe className="h-3 w-3 flex-shrink-0 text-amber-400" />
                )}
              </div>
              <div className="mt-0.5 flex items-center justify-between gap-1 text-[10px] text-slate-400">
                <span>
                  {slot.player ? `${slot.player.role} · OVR ${slot.player.rating}` : `Slot #${slot.position}`}
                </span>
                {slot.player && (
                  <span className="font-mono font-bold text-amber-300 tabular-nums">
                    {slot.isRetained ? 'RET ' : ''}
                    {formatLakhs(slot.priceLakhs, { compact: true })}
                  </span>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
