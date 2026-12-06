'use client';

import React, { useMemo, useState } from 'react';
import {
  Bot,
  Crown,
  FastForward,
  Flag,
  Gavel,
  Pause,
  Play,
  RotateCcw,
  Search,
  SkipForward,
  Sliders,
  UserCheck,
  X,
} from 'lucide-react';
import { SET_LABELS } from '@/engine/constants';
import { formatLakhs } from '@/engine/format';
import type { AuctionState, BotPersonality } from '@/engine/types';
import { useAuction } from '@/store/AuctionContext';
import { TeamCrest } from './TeamCrest';

const PERSONALITIES: Array<{ id: BotPersonality; label: string }> = [
  { id: 'aggressive', label: 'Aggressive' },
  { id: 'star_chaser', label: 'Star Chaser' },
  { id: 'balanced', label: 'Balanced' },
  { id: 'value_hunter', label: 'Value Hunter' },
];

export function HostControlDrawer({
  state,
  open,
  onClose,
}: {
  state: AuctionState;
  open: boolean;
  onClose: () => void;
}) {
  const { dispatch } = useAuction();
  const [searchQuery, setSearchQuery] = useState('');

  const filteredQueue = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return state.queue
      .map((id) => state.playersById[id])
      .filter((p) => {
        if (!p) return false;
        if (!q) return true;
        return (
          p.name.toLowerCase().includes(q) ||
          p.role.toLowerCase().includes(q) ||
          p.nationality.toLowerCase().includes(q)
        );
      })
      .slice(0, 12);
  }, [state.queue, state.playersById, searchQuery]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Room Host Full Control Console"
      className="fixed inset-0 z-50 flex items-center justify-end bg-slate-950/75 backdrop-blur-sm"
    >
      <div className="glass-panel flex h-full w-full max-w-xl flex-col overflow-hidden border-l border-amber-400/30">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 bg-slate-950/80 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/20 text-amber-300">
              <Crown className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-xl font-extrabold uppercase tracking-wider text-white">
                Host Control Console
              </h2>
              <p className="text-xs text-slate-400">
                Full authority over clock, rules, lots, nominations, and all 10 franchises.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Host Control Console"
            className="rounded-lg border border-white/15 bg-slate-900 p-2 text-slate-300 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {/* 1. Live Lot & Clock Powers */}
          <section className="rounded-2xl border border-white/10 bg-slate-950/70 p-4">
            <div className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-amber-300">
              <Sliders className="h-3.5 w-3.5" />
              Lot &amp; Broadcast Clock Controls
            </div>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              <button
                type="button"
                onClick={() =>
                  dispatch({
                    type: state.isPaused ? 'RESUME' : 'PAUSE',
                    nowMs: Date.now(),
                  })
                }
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-slate-900 px-3 py-2.5 text-xs font-bold text-white hover:border-amber-400/50"
              >
                {state.isPaused ? (
                  <>
                    <Play className="h-3.5 w-3.5 text-emerald-400" />
                    Resume Clock
                  </>
                ) : (
                  <>
                    <Pause className="h-3.5 w-3.5 text-amber-400" />
                    Pause Clock
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => dispatch({ type: 'HAMMER', nowMs: Date.now() })}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3 py-2.5 text-xs font-bold text-emerald-200 hover:bg-emerald-500/25"
              >
                <Gavel className="h-3.5 w-3.5" />
                Hammer Now
              </button>

              <button
                type="button"
                disabled={state.bidHistory.length === 0}
                onClick={() => dispatch({ type: 'UNDO_LAST_BID', nowMs: Date.now() })}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-slate-900 px-3 py-2.5 text-xs font-bold text-slate-200 hover:border-amber-400/50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Undo Last Bid
              </button>

              <button
                type="button"
                onClick={() => dispatch({ type: 'SKIP_PLAYER', nowMs: Date.now() })}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-slate-900 px-3 py-2.5 text-xs font-bold text-slate-200 hover:border-sky-400/50"
              >
                <SkipForward className="h-3.5 w-3.5 text-sky-400" />
                Skip Lot
              </button>

              {!state.acceleratedRoundStarted && (
                <button
                  type="button"
                  onClick={() => {
                    dispatch({ type: 'TRIGGER_ACCELERATED_ROUND', nowMs: Date.now() });
                    onClose();
                  }}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-purple-400/40 bg-purple-500/15 px-3 py-2.5 text-xs font-bold text-purple-200 hover:bg-purple-500/25"
                >
                  <FastForward className="h-3.5 w-3.5" />
                  Accelerated (Set 8)
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  dispatch({ type: 'END_AUCTION', nowMs: Date.now() });
                  onClose();
                }}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-rose-500/45 bg-rose-500/20 px-3 py-2.5 text-xs font-bold text-rose-200 hover:bg-rose-500/35"
              >
                <Flag className="h-3.5 w-3.5" />
                Conclude &amp; Crown
              </button>
            </div>

            {/* Speed & RTM Controls */}
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-3 text-xs">
              <div className="flex items-center gap-1.5">
                <span className="font-semibold text-slate-400">Clock Speed:</span>
                {([1, 2, 3] as const).map((sp) => (
                  <button
                    key={sp}
                    type="button"
                    onClick={() => dispatch({ type: 'SET_SPEED', speedMultiplier: sp })}
                    className={`rounded-lg px-2.5 py-1 font-mono font-bold ${
                      state.settings.speedMultiplier === sp
                        ? 'bg-amber-500 text-slate-950'
                        : 'bg-slate-900 text-slate-300 hover:text-white'
                    }`}
                  >
                    {sp}x
                  </button>
                ))}
              </div>

              <label className="inline-flex cursor-pointer items-center gap-2 font-semibold text-slate-200">
                <input
                  type="checkbox"
                  checked={state.settings.rtmEnabled}
                  onChange={(e) =>
                    dispatch({ type: 'TOGGLE_RTM', enabled: e.target.checked })
                  }
                  className="h-4 w-4 accent-amber-500"
                />
                <span>RTM Cards {state.settings.rtmEnabled ? 'ON' : 'OFF'}</span>
              </label>
            </div>
          </section>

          {/* 2. Jump to Set or Nominate Specific Player */}
          <section className="rounded-2xl border border-white/10 bg-slate-950/70 p-4">
            <div className="mb-2.5 text-xs font-bold uppercase tracking-widest text-sky-300">
              Jump to Set or Nominate Player Now
            </div>

            <div className="mb-3 flex flex-wrap gap-1.5">
              {[1, 2, 3, 4, 5, 6, 7].map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => dispatch({ type: 'JUMP_TO_SET', setNumber: s, nowMs: Date.now() })}
                  className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold transition ${
                    state.currentSet === s
                      ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                      : 'border-white/10 bg-slate-900 text-slate-300 hover:border-white/25'
                  }`}
                >
                  S{s}: {SET_LABELS[s]?.code}
                </button>
              ))}
            </div>

            <div className="relative mb-2">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search queued players to nominate next..."
                className="w-full rounded-xl border border-white/15 bg-slate-900 py-2 pl-9 pr-3 text-xs text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
              />
            </div>

            <div className="max-h-40 space-y-1.5 overflow-y-auto pr-1">
              {filteredQueue.length === 0 ? (
                <p className="text-xs text-slate-500">No matching players in queue.</p>
              ) : (
                filteredQueue.map((p) => {
                  if (!p) return null;
                  return (
                    <div
                      key={p.id}
                      className="flex items-center justify-between rounded-lg border border-white/10 bg-slate-900/80 px-3 py-1.5 text-xs"
                    >
                      <div className="min-w-0 pr-2">
                        <span className="font-bold text-white">{p.name}</span>
                        <span className="ml-2 text-[11px] text-slate-400">
                          {p.role} • S{p.set} • {formatLakhs(p.basePriceLakhs, { compact: true })}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          dispatch({ type: 'NOMINATE', playerId: p.id, nowMs: Date.now() })
                        }
                        className="shrink-0 rounded-md bg-amber-500/20 px-2.5 py-1 font-display text-[11px] font-bold uppercase text-amber-300 hover:bg-amber-500/35"
                      >
                        Nominate
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </section>

          {/* 3. All 10 Franchises Live Management */}
          <section className="rounded-2xl border border-white/10 bg-slate-950/70 p-4">
            <div className="mb-3 text-xs font-bold uppercase tracking-widest text-emerald-300">
              All 10 Franchises — AI / Human / Personality Control
            </div>

            <div className="space-y-2">
              {Object.values(state.franchises).map((team) => {
                const isLocal = state.localTeamId === team.id;
                return (
                  <div
                    key={team.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-slate-900/75 px-3 py-2 text-xs"
                  >
                    <div className="flex items-center gap-2">
                      <TeamCrest teamId={team.id} size="xs" />
                      <div>
                        <div className="flex items-center gap-1.5 font-bold text-white">
                          <span>{team.shortName}</span>
                          {isLocal && (
                            <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[9px] text-emerald-300">
                              YOU
                            </span>
                          )}
                        </div>
                        <div className="font-mono text-[10px] text-slate-400 tabular-nums">
                          {formatLakhs(team.purseLakhs, { compact: true })} • {team.roster.length}/25
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <select
                        aria-label={`${team.shortName} AI Personality`}
                        value={team.personality}
                        onChange={(e) =>
                          dispatch({
                            type: 'CONFIGURE_TEAM',
                            teamId: team.id,
                            personality: e.target.value as BotPersonality,
                          })
                        }
                        className="rounded-lg border border-white/15 bg-slate-950 px-2 py-1 text-[11px] text-slate-200 focus:border-amber-400 focus:outline-none"
                      >
                        {PERSONALITIES.map((per) => (
                          <option key={per.id} value={per.id}>
                            {per.label}
                          </option>
                        ))}
                      </select>

                      <button
                        type="button"
                        onClick={() =>
                          dispatch({
                            type: 'CONFIGURE_TEAM',
                            teamId: team.id,
                            controllerType: team.controllerType === 'bot' ? 'human' : 'bot',
                            controllerName:
                              team.controllerType === 'bot'
                                ? `${team.shortName} Manager`
                                : `${team.shortName} AI`,
                            copilotActive: false,
                          })
                        }
                        className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-bold ${
                          team.controllerType === 'human'
                            ? 'border-emerald-500/35 bg-emerald-500/15 text-emerald-200'
                            : 'border-white/15 bg-slate-950 text-slate-300'
                        }`}
                      >
                        {team.controllerType === 'human' ? (
                          <>
                            <UserCheck className="h-3 w-3" />
                            Human
                          </>
                        ) : (
                          <>
                            <Bot className="h-3 w-3" />
                            AI Bot
                          </>
                        )}
                      </button>

                      {team.controllerType === 'human' && (
                        <button
                          type="button"
                          onClick={() =>
                            dispatch({
                              type: 'SET_COPILOT',
                              teamId: team.id,
                              active: !team.copilotActive,
                            })
                          }
                          className={`rounded-lg px-2 py-1 text-[10px] font-bold ${
                            team.copilotActive
                              ? 'bg-amber-500/25 text-amber-300'
                              : 'bg-slate-800 text-slate-400'
                          }`}
                        >
                          {team.copilotActive ? 'Co-Pilot ON' : 'Manual'}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
