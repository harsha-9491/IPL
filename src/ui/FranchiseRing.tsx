'use client';

import React from 'react';
import { Bot, Cpu, UserCheck } from 'lucide-react';
import { FRANCHISE_BY_ID, MAX_OVERSEAS_PLAYERS, MAX_SQUAD_SIZE } from '@/engine/constants';
import { formatLakhs } from '@/engine/format';
import type { AuctionState } from '@/engine/types';
import type { FranchiseId } from '@/lib/schemas/player';
import { TeamCrest } from './TeamCrest';

export function FranchiseRing({
  state,
  selectedInspectTeam,
  onInspectTeam,
}: {
  state: AuctionState;
  selectedInspectTeam: FranchiseId;
  onInspectTeam: (teamId: FranchiseId) => void;
}) {
  const teams = Object.values(state.franchises);

  return (
    <section aria-label="10-Franchise Live Ring" className="space-y-2.5">
      <div className="flex items-center justify-between px-1">
        <h3 className="font-display text-sm font-bold uppercase tracking-widest text-slate-200">
          10-Franchise Standings
        </h3>
        <span className="font-mono text-xs text-slate-400 tabular-nums">
          {state.soldLedger.length} Sold • {state.queue.length} Left
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-5 xl:grid-cols-2">
        {teams.map((team) => {
          const meta = FRANCHISE_BY_ID[team.id];
          const isLeading = state.currentBidderId === team.id;
          const isLocal = state.localTeamId === team.id;
          const isInspected = selectedInspectTeam === team.id;
          const pursePct =
            team.initialPurseLakhs > 0
              ? Math.max(0, Math.min(100, Math.round((team.purseLakhs / team.initialPurseLakhs) * 100)))
              : 0;

          return (
            <button
              key={team.id}
              type="button"
              onClick={() => onInspectTeam(team.id)}
              style={
                isLeading
                  ? {
                      borderColor: meta.primaryColor,
                      boxShadow: `0 0 26px ${meta.glowColor}`,
                    }
                  : undefined
              }
              className={`group relative flex flex-col justify-between rounded-xl border p-2.5 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                isLeading
                  ? 'bg-slate-900/95'
                  : isInspected
                    ? 'border-amber-400/50 bg-slate-900/85'
                    : 'border-white/10 bg-slate-900/65 hover:border-white/25 hover:bg-slate-900/85'
              }`}
            >
              {isLeading && (
                <span
                  className="absolute inset-x-0 top-0 h-0.5 rounded-t-xl"
                  style={{ backgroundColor: meta.primaryColor }}
                />
              )}

              <div className="flex items-center justify-between gap-1.5">
                <div className="flex items-center gap-1.5">
                  <TeamCrest teamId={team.id} size="sm" />
                  {isLocal && (
                    <span className="inline-flex items-center gap-0.5 rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
                      <UserCheck className="h-2.5 w-2.5" />
                      YOU
                    </span>
                  )}
                  {team.copilotActive && (
                    <span className="inline-flex items-center gap-0.5 rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                      <Cpu className="h-2.5 w-2.5" />
                      CO-PILOT
                    </span>
                  )}
                  {!isLocal && team.controllerType === 'bot' && (
                    <span className="hidden items-center gap-0.5 text-[10px] text-slate-500 sm:inline-flex">
                      <Bot className="h-3 w-3" />
                    </span>
                  )}
                </div>

                {isLeading && (
                  <span className="rounded bg-amber-400/25 px-1.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-amber-300">
                    LEAD
                  </span>
                )}
              </div>

              <div className="mt-2 flex items-baseline justify-between gap-1">
                <span className="font-mono text-sm font-extrabold text-white tabular-nums">
                  {formatLakhs(team.purseLakhs, { compact: true })}
                </span>
                <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                  {team.roster.length}/{MAX_SQUAD_SIZE} · {team.overseasCount}/{MAX_OVERSEAS_PLAYERS} OS
                </span>
              </div>

              <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{ width: `${pursePct}%`, backgroundColor: meta.primaryColor }}
                />
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
