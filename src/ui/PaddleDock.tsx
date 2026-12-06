'use client';

import React from 'react';
import { AlertCircle, CheckCircle2, Gavel, Hand } from 'lucide-react';
import {
  FRANCHISE_BY_ID,
  MAX_OVERSEAS_PLAYERS,
  MAX_SQUAD_SIZE,
  QUICK_REACTIONS,
} from '@/engine/constants';
import { formatLakhs } from '@/engine/format';
import type { AuctionState } from '@/engine/types';
import { getBidIncrementLakhs, validateBid } from '@/engine/validation';
import { useAuction } from '@/store/AuctionContext';
import { TeamCrest } from './TeamCrest';

export function PaddleDock({ state }: { state: AuctionState }) {
  const { dispatch, displayName } = useAuction();
  const localTeam = state.localTeamId ? state.franchises[state.localTeamId] : null;
  const teamMeta = localTeam ? FRANCHISE_BY_ID[localTeam.id] : null;

  const validation = localTeam ? validateBid(state, localTeam.id) : null;
  const isLeading = localTeam ? state.currentBidderId === localTeam.id : false;
  const increment =
    state.currentBidderId !== null ? getBidIncrementLakhs(state.currentBidLakhs) : 0;

  const handleRaisePaddle = () => {
    if (!localTeam || !validation?.valid) return;
    dispatch({
      type: 'BID',
      teamId: localTeam.id,
      bidLakhs: validation.requiredBidLakhs,
      nowMs: Date.now(),
      isBot: false,
    });
  };

  const handleReaction = (reactionId: (typeof QUICK_REACTIONS)[number]['id']) => {
    dispatch({
      type: 'SEND_REACTION',
      reactionId,
      senderName: displayName,
      teamId: localTeam?.id ?? null,
      nowMs: Date.now(),
    });
  };

  if (!localTeam || !teamMeta) {
    return (
      <div className="glass-panel rounded-xl p-4 text-center text-sm text-slate-300">
        Spectator Mode — Watching 10 AI Franchises Battle Live
      </div>
    );
  }

  return (
    <>
      {/* Desktop / Tablet Command Paddle */}
      <div className="glass-panel-gold hidden rounded-2xl p-4 sm:block">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <TeamCrest teamId={teamMeta.id} size="lg" />
            <div>
              <div className="flex items-center gap-2">
                <span className="font-display text-xl font-bold text-white">
                  {teamMeta.name}
                </span>
                {localTeam.copilotActive && (
                  <span className="rounded bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-300">
                    Co-Pilot Active (Bid to Reclaim)
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-3 font-mono text-xs text-slate-300 tabular-nums">
                <span>
                  Purse: <strong className="text-amber-300">{formatLakhs(localTeam.purseLakhs)}</strong>
                </span>
                <span>•</span>
                <span>
                  Squad: <strong>{localTeam.roster.length}/{MAX_SQUAD_SIZE}</strong>
                </span>
                <span>•</span>
                <span>
                  Overseas: <strong>{localTeam.overseasCount}/{MAX_OVERSEAS_PLAYERS}</strong>
                </span>
                {validation && validation.mandatoryReserveLakhs > 0 && (
                  <span className="text-slate-400">
                    (Max Bid {formatLakhs(validation.maxAllowedBidLakhs, { compact: true })})
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {validation && !validation.valid && (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-300">
                {isLeading ? (
                  <>
                    <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                    <span className="text-emerald-300">You hold the highest bid</span>
                  </>
                ) : (
                  <>
                    <AlertCircle className="h-4 w-4 text-amber-400" />
                    <span>{validation.reason}</span>
                  </>
                )}
              </span>
            )}

            <button
              type="button"
              onClick={handleRaisePaddle}
              disabled={!validation?.valid}
              className={`inline-flex items-center gap-2.5 rounded-xl px-6 py-3.5 font-display text-lg font-extrabold uppercase tracking-wider transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 ${
                validation?.valid
                  ? 'bg-gradient-to-r from-amber-300 via-amber-400 to-orange-500 text-slate-950 shadow-[0_0_28px_rgba(245,158,11,0.45)] hover:brightness-110 active:scale-[0.98]'
                  : 'cursor-not-allowed border border-white/10 bg-slate-800/80 text-slate-500'
              }`}
            >
              <Hand className="h-5 w-5" />
              <span>
                RAISE PADDLE (
                {increment > 0
                  ? `+${formatLakhs(increment, { compact: true })} → ${formatLakhs(validation?.requiredBidLakhs ?? 0, { compact: true })}`
                  : formatLakhs(validation?.requiredBidLakhs ?? 0, { compact: true })}
                )
              </span>
            </button>
          </div>
        </div>

        {/* Quick Reactions Bar */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {QUICK_REACTIONS.map((r, idx) => (
              <button
                key={r.id}
                type="button"
                onClick={() => handleReaction(r.id)}
                className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-slate-900/85 px-3 py-1 text-xs font-medium text-slate-200 transition hover:border-amber-400/50 hover:bg-slate-800 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                title={`Shortcut: ${idx + 1}`}
              >
                <span>{r.emoji}</span>
                <span>{r.label}</span>
              </button>
            ))}
          </div>
          <span className="text-[11px] text-slate-500">
            Shortcuts: <kbd className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-slate-300">Space</kbd> Bid ·{' '}
            <kbd className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-slate-300">1-6</kbd> React
          </span>
        </div>
      </div>

      {/* Mobile Thumb-Reachable Pinned Bottom Paddle Dock */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-amber-400/30 bg-[#050914]/95 px-3 pb-3 pt-2 backdrop-blur-xl sm:hidden">
        <div className="mb-2 flex items-center justify-between font-mono text-[11px] text-slate-300 tabular-nums">
          <span className="font-bold text-amber-300">
            {teamMeta.shortName}: {formatLakhs(localTeam.purseLakhs, { compact: true })}
          </span>
          <span>
            Squad {localTeam.roster.length}/{MAX_SQUAD_SIZE} · OS {localTeam.overseasCount}/
            {MAX_OVERSEAS_PLAYERS}
          </span>
        </div>

        <button
          type="button"
          onClick={handleRaisePaddle}
          disabled={!validation?.valid}
          className={`flex w-full items-center justify-center gap-2 rounded-xl py-3.5 font-display text-lg font-extrabold uppercase tracking-wider shadow-xl transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
            validation?.valid
              ? 'bg-gradient-to-r from-amber-300 via-amber-400 to-orange-500 text-slate-950 active:scale-[0.98]'
              : 'border border-white/10 bg-slate-800 text-slate-400'
          }`}
        >
          <Gavel className="h-5 w-5" />
          <span>
            {validation?.valid
              ? `RAISE PADDLE (${increment > 0 ? `+${formatLakhs(increment, { compact: true })} → ` : ''}${formatLakhs(validation.requiredBidLakhs, { compact: true })})`
              : isLeading
                ? 'LEADING BID'
                : validation?.reason ?? 'WAIT'}
          </span>
        </button>

        <div className="mt-2 flex items-center justify-between gap-1 overflow-x-auto">
          {QUICK_REACTIONS.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => handleReaction(r.id)}
              aria-label={r.label}
              className="flex-1 rounded-lg border border-white/10 bg-slate-900 py-1.5 text-center text-base active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              {r.emoji}
            </button>
          ))}
        </div>
      </div>
    </>
  );
}
