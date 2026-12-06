'use client';

import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Captions, Crown, Gavel, History, LayoutGrid, ListOrdered, RotateCcw, ShieldAlert, SkipForward, Sparkles } from 'lucide-react';
import { FRANCHISE_BY_ID, QUICK_REACTIONS, SET_LABELS } from '@/engine/constants';
import { formatLakhs } from '@/engine/format';
import type { AuctionState } from '@/engine/types';
import { validateBid } from '@/engine/validation';
import type { FranchiseId } from '@/lib/schemas/player';
import { useAuction } from '@/store/AuctionContext';
import { BottomTicker } from './BottomTicker';
import { CountdownRing } from './CountdownRing';
import { FranchiseRing } from './FranchiseRing';
import { GavelSlamOverlay } from './GavelSlamOverlay';
import { PaddleDock } from './PaddleDock';
import { PitchVisualizer } from './PitchVisualizer';
import { PlayerHoloCard } from './PlayerHoloCard';

export function AuctionStage({ state }: { state: AuctionState }) {
  const { dispatch, caption, displayName } = useAuction();
  const [activeTab, setActiveTab] = useState<'stage' | 'pitch' | 'ledger'>('stage');
  const [inspectedTeam, setInspectedTeam] = useState<FranchiseId>(
    state.localTeamId ?? 'CSK',
  );

  const activePlayer = state.currentPlayerId
    ? state.playersById[state.currentPlayerId] ?? null
    : null;

  // Ambient stadium glow driven by current bid (<5Cr blue, 5-10Cr gold, 10Cr+ crimson)
  const ambientGlow =
    state.currentBidLakhs >= 1000
      ? 'radial-gradient(circle at 50% 18%, rgba(239, 68, 68, 0.34), rgba(6, 11, 25, 0) 64%)'
      : state.currentBidLakhs >= 500
        ? 'radial-gradient(circle at 50% 18%, rgba(245, 158, 11, 0.30), rgba(6, 11, 25, 0) 64%)'
        : 'radial-gradient(circle at 50% 18%, rgba(56, 189, 248, 0.24), rgba(6, 11, 25, 0) 64%)';

  // Keyboard-operable bidding & quick reactions
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
        return;
      }

      if ((e.code === 'Space' || e.key === 'b' || e.key === 'B') && state.localTeamId) {
        const res = validateBid(state, state.localTeamId);
        if (res.valid) {
          e.preventDefault();
          dispatch({
            type: 'BID',
            teamId: state.localTeamId,
            bidLakhs: res.requiredBidLakhs,
            nowMs: Date.now(),
            isBot: false,
          });
        }
      } else if (
        (e.key === 'p' || e.key === 'P') &&
        (state.localTeamId === state.hostTeamId || state.roomMode === 'SOLO')
      ) {
        e.preventDefault();
        dispatch({
          type: state.isPaused ? 'RESUME' : 'PAUSE',
          nowMs: Date.now(),
        });
      } else if (e.key >= '1' && e.key <= '6') {
        const idx = Number(e.key) - 1;
        const r = QUICK_REACTIONS[idx];
        if (r) {
          dispatch({
            type: 'SEND_REACTION',
            reactionId: r.id,
            senderName: displayName,
            teamId: state.localTeamId,
            nowMs: Date.now(),
          });
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [state, dispatch, displayName]);

  const handleInspectTeam = (teamId: FranchiseId) => {
    setInspectedTeam(teamId);
    setActiveTab('pitch');
  };

  const recentReactions = state.reactions.slice(-5);
  const rtmCandidateTeam = state.rtmCandidateTeamId
    ? state.franchises[state.rtmCandidateTeamId]
    : null;
  const isLocalRtmDecision =
    state.phase === 'RTM_PENDING' &&
    state.rtmCandidateTeamId !== null &&
    state.rtmCandidateTeamId === state.localTeamId &&
    !rtmCandidateTeam?.copilotActive;

  return (
    <div className="relative min-h-[calc(100vh-64px)] pb-36 sm:pb-16">
      {/* Ambient Stadium Lighting Layer */}
      <div
        aria-hidden="true"
        style={{ backgroundImage: ambientGlow }}
        className="pointer-events-none fixed inset-0 z-0 transition-all duration-700"
      />

      {/* Floating Quick Reactions */}
      <div
        aria-live="off"
        className="pointer-events-none fixed right-4 top-20 z-30 flex flex-col items-end gap-2 sm:right-8"
      >
        <AnimatePresence>
          {recentReactions.map((r) => (
            <motion.div
              key={r.id}
              initial={{ opacity: 0, y: 18, scale: 0.85 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -20, scale: 0.9 }}
              transition={{ duration: 0.35 }}
              className="glass-panel flex items-center gap-2 rounded-full px-3 py-1.5 text-xs shadow-lg"
            >
              <span className="text-base">{r.emoji}</span>
              <span className="font-semibold text-white">{r.label}</span>
              <span className="text-[10px] text-amber-300">
                {r.teamId ?? r.senderName}
              </span>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      <main className="relative z-10 mx-auto max-w-[1600px] px-3 pt-3 sm:px-5">
        {/* Sub-nav Tabs: Live Stage / Pitch Visualizer / Auction Ledger */}
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex rounded-xl border border-white/10 bg-slate-900/75 p-1">
            <button
              type="button"
              onClick={() => setActiveTab('stage')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold uppercase tracking-wider transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                activeTab === 'stage'
                  ? 'bg-amber-500 text-slate-950 shadow'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              Live Stage
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('pitch')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold uppercase tracking-wider transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                activeTab === 'pitch'
                  ? 'bg-amber-500 text-slate-950 shadow'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              Playing XI Pitch
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('ledger')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold uppercase tracking-wider transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                activeTab === 'ledger'
                  ? 'bg-amber-500 text-slate-950 shadow'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <History className="h-3.5 w-3.5" />
              Sold & Unsold ({state.soldLedger.length}/{state.unsoldIds.length})
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
            {(state.localTeamId === state.hostTeamId ||
              state.roomMode === 'SOLO' ||
              state.roomMode === 'PRIVATE') && (
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => dispatch({ type: 'HAMMER', nowMs: Date.now() })}
                  className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-bold text-emerald-200 transition hover:bg-emerald-500/25"
                  title="Force Hammer Now (Sold/Unsold)"
                >
                  <Gavel className="h-3 w-3" />
                  Hammer
                </button>
                <button
                  type="button"
                  disabled={state.bidHistory.length === 0}
                  onClick={() => dispatch({ type: 'UNDO_LAST_BID', nowMs: Date.now() })}
                  className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-slate-900 px-2.5 py-1 text-[11px] font-bold text-slate-200 transition hover:border-amber-400/50 disabled:opacity-40"
                  title="Undo Last Bid"
                >
                  <RotateCcw className="h-3 w-3" />
                  Undo Bid
                </button>
                <button
                  type="button"
                  onClick={() => dispatch({ type: 'SKIP_PLAYER', nowMs: Date.now() })}
                  className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-slate-900 px-2.5 py-1 text-[11px] font-bold text-slate-200 transition hover:border-sky-400/50"
                  title="Skip current player to Unsold pool"
                >
                  <SkipForward className="h-3 w-3 text-sky-400" />
                  Skip
                </button>
                <span className="hidden items-center gap-1 rounded-lg border border-amber-400/30 bg-amber-500/10 px-2 py-1 text-[10px] font-bold uppercase text-amber-300 md:inline-flex">
                  <Crown className="h-3 w-3" />
                  Host Active
                </span>
              </div>
            )}
            <span className="hidden items-center gap-1.5 sm:inline-flex">
              <ListOrdered className="h-3.5 w-3.5 text-amber-400" />
              Set {state.currentSet}: <strong className="text-slate-200">{SET_LABELS[state.currentSet]?.name}</strong>
            </span>
          </div>
        </div>

        {/* RTM Decision Banner when active */}
        {state.phase === 'RTM_PENDING' && state.rtmCandidateTeamId && activePlayer && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-purple-400/60 bg-purple-950/70 p-4 shadow-xl backdrop-blur-xl">
            <div className="flex items-center gap-3">
              <ShieldAlert className="h-6 w-6 text-purple-300" />
              <div>
                <div className="font-display text-lg font-bold uppercase tracking-wider text-white">
                  Right To Match (RTM) Opportunity — {FRANCHISE_BY_ID[state.rtmCandidateTeamId].name}
                </div>
                <div className="text-xs text-purple-200">
                  Match {state.rtmOriginalBidderId}&apos;s winning bid of{' '}
                  <strong className="font-mono">{formatLakhs(state.currentBidLakhs)}</strong> for{' '}
                  <strong>{activePlayer.name}</strong>?
                </div>
              </div>
            </div>

            {isLocalRtmDecision ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    dispatch({
                      type: 'USE_RTM',
                      teamId: state.rtmCandidateTeamId!,
                      accept: true,
                      nowMs: Date.now(),
                    })
                  }
                  className="rounded-xl bg-purple-500 px-4 py-2 font-display text-sm font-bold uppercase tracking-wider text-white hover:bg-purple-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                >
                  Exercise RTM
                </button>
                <button
                  type="button"
                  onClick={() =>
                    dispatch({
                      type: 'USE_RTM',
                      teamId: state.rtmCandidateTeamId!,
                      accept: false,
                      nowMs: Date.now(),
                    })
                  }
                  className="rounded-xl border border-white/20 bg-slate-900 px-4 py-2 font-display text-sm font-bold uppercase tracking-wider text-slate-300 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                >
                  Decline
                </button>
              </div>
            ) : (
              <span className="font-mono text-xs font-semibold text-purple-200">
                Awaiting {state.rtmCandidateTeamId} decision…
              </span>
            )}
          </div>
        )}

        {activeTab === 'stage' && (
          <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
            {/* Left/Center Broadcast Stage (8 cols on xl) */}
            <div className="space-y-3 xl:col-span-8">
              <div className="grid grid-cols-1 items-center gap-4 lg:grid-cols-12">
                {/* Holographic Player Card */}
                <div className="lg:col-span-8">
                  {activePlayer ? (
                    <PlayerHoloCard player={activePlayer} state={state} />
                  ) : (
                    <div className="glass-panel rounded-2xl p-8 text-center text-slate-400">
                      Preparing next player lot…
                    </div>
                  )}
                </div>

                {/* Countdown Ring + Live Bid Feed */}
                <div className="flex flex-col items-center gap-3 lg:col-span-4">
                  <CountdownRing state={state} />

                  {/* Mini Bid Trail */}
                  <div className="glass-panel w-full rounded-xl p-3">
                    <div className="mb-1.5 text-[10px] font-bold uppercase tracking-widest text-slate-400">
                      Live Paddle Feed
                    </div>
                    {state.bidHistory.length === 0 ? (
                      <div className="text-xs text-slate-500">No bids placed on this lot yet.</div>
                    ) : (
                      <div className="space-y-1">
                        {[...state.bidHistory]
                          .reverse()
                          .slice(0, 4)
                          .map((b) => (
                            <div
                              key={b.id}
                              className="flex items-center justify-between text-xs"
                            >
                              <span className="flex items-center gap-1.5 font-semibold text-slate-200">
                                <span
                                  className="h-2 w-2 rounded-full"
                                  style={{
                                    backgroundColor: FRANCHISE_BY_ID[b.teamId].primaryColor,
                                  }}
                                />
                                {b.teamId}
                                {b.isCopilot && (
                                  <span className="text-[10px] text-amber-300">(AI Co-Pilot)</span>
                                )}
                              </span>
                              <span className="font-mono font-bold text-amber-300 tabular-nums">
                                {formatLakhs(b.amountLakhs, { compact: true })}
                              </span>
                            </div>
                          ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Accessibility Broadcast Captions Bar */}
              <div
                aria-live="polite"
                className="flex items-center gap-2.5 rounded-xl border border-white/10 bg-slate-950/80 px-3.5 py-2 text-xs text-slate-200"
              >
                <Captions className="h-4 w-4 flex-shrink-0 text-amber-400" />
                <span className="font-semibold uppercase tracking-wider text-slate-400">
                  CC:
                </span>
                <span className="truncate font-medium">
                  {caption?.text ?? 'Broadcast studio live — ready for the next hammer.'}
                </span>
              </div>

              {/* Raise Paddle & Reactions Dock */}
              <PaddleDock state={state} />
            </div>

            {/* Right Sidebar: 10-Franchise Ring (4 cols on xl) */}
            <div className="xl:col-span-4">
              <FranchiseRing
                state={state}
                selectedInspectTeam={inspectedTeam}
                onInspectTeam={handleInspectTeam}
              />
            </div>
          </div>
        )}

        {activeTab === 'pitch' && (
          <PitchVisualizer
            state={state}
            selectedTeamId={inspectedTeam}
            onSelectTeam={setInspectedTeam}
          />
        )}

        {activeTab === 'ledger' && (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="glass-panel rounded-2xl p-4">
              <h3 className="mb-3 font-display text-lg font-bold uppercase tracking-wider text-emerald-300">
                Sold Players ({state.soldLedger.length})
              </h3>
              {state.soldLedger.length === 0 ? (
                <p className="text-xs text-slate-500">No players sold yet.</p>
              ) : (
                <div className="max-h-[440px] space-y-2 overflow-y-auto pr-1">
                  {[...state.soldLedger].reverse().map((s) => {
                    const p = state.playersById[s.playerId];
                    if (!p) return null;
                    return (
                      <div
                        key={`${s.playerId}-${s.timestampMs}`}
                        className="flex items-center justify-between rounded-xl border border-white/10 bg-slate-950/60 px-3 py-2 text-xs"
                      >
                        <div>
                          <span className="font-bold text-white">{p.name}</span>
                          <span className="ml-2 text-slate-400">{p.role}</span>
                          {s.rtmUsed && (
                            <span className="ml-2 rounded bg-purple-500/20 px-1.5 py-0.5 text-[10px] text-purple-200">
                              RTM
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="rounded bg-slate-800 px-2 py-0.5 font-display font-bold text-slate-200">
                            {s.teamId}
                          </span>
                          <span className="font-mono font-bold text-amber-300 tabular-nums">
                            {formatLakhs(s.priceLakhs, { compact: true })}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="glass-panel rounded-2xl p-4">
              <h3 className="mb-3 font-display text-lg font-bold uppercase tracking-wider text-slate-300">
                Unsold / Accelerated Pool ({state.unsoldIds.length})
              </h3>
              {state.unsoldIds.length === 0 ? (
                <p className="text-xs text-slate-500">No unsold players yet.</p>
              ) : (
                <div className="max-h-[440px] space-y-2 overflow-y-auto pr-1">
                  {state.unsoldIds.map((id) => {
                    const p = state.playersById[id];
                    if (!p) return null;
                    return (
                      <div
                        key={id}
                        className="flex items-center justify-between rounded-xl border border-white/10 bg-slate-950/60 px-3 py-2 text-xs"
                      >
                        <div>
                          <span className="font-bold text-slate-200">{p.name}</span>
                          <span className="ml-2 text-slate-400">{p.role}</span>
                        </div>
                        <span className="font-mono text-slate-400 tabular-nums">
                          Base {formatLakhs(p.basePriceLakhs, { compact: true })}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      {/* Full-Screen Gavel Slam Stamp */}
      <GavelSlamOverlay state={state} />

      {/* Continuous Bottom Broadcast Ticker */}
      <BottomTicker state={state} />
    </div>
  );
}
