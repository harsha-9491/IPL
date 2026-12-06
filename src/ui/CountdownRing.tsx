'use client';

import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Flame, Gavel, PauseCircle } from 'lucide-react';
import { BID_RESET_TIMER_MS, FRANCHISE_BY_ID, INITIAL_TIMER_MS } from '@/engine/constants';
import { formatLakhs } from '@/engine/format';
import type { AuctionState } from '@/engine/types';
import { TeamCrest } from './TeamCrest';

const DIAL_TICKS = Array.from({ length: 24 }, (_, i) => i * 15);

export function CountdownRing({ state }: { state: AuctionState }) {
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    if (state.isPaused) return;
    const id = setInterval(() => setNowMs(Date.now()), 50);
    return () => clearInterval(id);
  }, [state.isPaused]);

  const totalDurationMs =
    state.bidHistory.length > 0
      ? state.settings.speedMultiplier === 3
        ? 2_500
        : state.settings.speedMultiplier === 2
          ? 4_000
          : BID_RESET_TIMER_MS
      : state.settings.speedMultiplier === 3
        ? 3_500
        : state.settings.speedMultiplier === 2
          ? 6_000
          : INITIAL_TIMER_MS;

  const remainingMs = state.isPaused
    ? (state.pausedRemainingMs ?? 0)
    : Math.max(0, state.phaseDeadlineMs - nowMs);

  const progress = Math.max(0, Math.min(1, remainingMs / totalDurationMs));
  const secondsDisplay = (remainingMs / 1000).toFixed(1);
  const isDanger = remainingMs <= 3_000 && state.phase !== 'HAMMER' && state.phase !== 'LOBBY';
  const isBiddingWar = state.bidHistory.length >= 6;

  const leadingMeta = state.currentBidderId ? FRANCHISE_BY_ID[state.currentBidderId] : null;

  const radius = 86;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - progress);

  const ringStroke = isDanger
    ? '#EF4444'
    : state.currentBidLakhs >= 1000
      ? '#F97316'
      : state.currentBidLakhs >= 500
        ? '#F59E0B'
        : '#38BDF8';

  return (
    <div className="relative flex flex-col items-center justify-center">
      {/* Team-color paddle-raise aura pulse on every bid */}
      <AnimatePresence mode="popLayout">
        <motion.div
          key={`pulse-${state.lotNumber}-${state.bidHistory.length}`}
          initial={{ scale: 0.85, opacity: 0.75 }}
          animate={{ scale: 1.3, opacity: 0 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.65, ease: 'easeOut' }}
          style={{
            background: leadingMeta
              ? `radial-gradient(circle, ${leadingMeta.glowColor} 0%, transparent 70%)`
              : 'radial-gradient(circle, rgba(56,189,248,0.28) 0%, transparent 70%)',
          }}
          className="pointer-events-none absolute inset-0 rounded-full"
        />
      </AnimatePresence>

      {/* Crimson heartbeat pulse in last 3 seconds */}
      <motion.div
        animate={
          isDanger && !state.isPaused
            ? {
                scale: [1, 1.055, 1],
                boxShadow: [
                  '0 0 24px rgba(239,68,68,0.3)',
                  '0 0 54px rgba(239,68,68,0.75)',
                  '0 0 24px rgba(239,68,68,0.3)',
                ],
              }
            : { scale: 1 }
        }
        transition={
          isDanger && !state.isPaused
            ? { duration: 0.9, repeat: Infinity, ease: 'easeInOut' }
            : { duration: 0.2 }
        }
        className="relative flex h-[222px] w-[222px] items-center justify-center rounded-full border border-white/10 bg-slate-950/85 shadow-[0_20px_60px_rgba(0,0,0,0.8)] backdrop-blur-xl"
      >
        <svg className="h-full w-full -rotate-90" viewBox="0 0 212 212" aria-hidden="true">
          {/* Outer chrono tick marks */}
          {DIAL_TICKS.map((deg) => (
            <line
              key={deg}
              x1="106"
              y1="6"
              x2="106"
              y2={deg % 90 === 0 ? '13' : '10'}
              stroke={deg % 90 === 0 ? 'rgba(245,158,11,0.65)' : 'rgba(255,255,255,0.18)'}
              strokeWidth={deg % 90 === 0 ? '2' : '1'}
              transform={`rotate(${deg} 106 106)`}
            />
          ))}

          <circle
            cx="106"
            cy="106"
            r={radius}
            fill="none"
            stroke="rgba(255,255,255,0.08)"
            strokeWidth="9"
          />
          <circle
            cx="106"
            cy="106"
            r={radius}
            fill="none"
            stroke={ringStroke}
            strokeWidth="9"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            style={{ transition: 'stroke-dashoffset 60ms linear, stroke 200ms ease' }}
          />
        </svg>

        <div className="absolute inset-0 flex flex-col items-center justify-center px-4 text-center">
          <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-slate-400">
            {state.currentBidderId ? 'HIGHEST BID' : 'OPENING RESERVE'}
          </span>

          <motion.div
            key={state.currentBidLakhs}
            initial={{ scale: 1.14, y: -2 }}
            animate={{ scale: 1, y: 0 }}
            transition={{ type: 'spring', stiffness: 450, damping: 24 }}
            className="mt-0.5 font-mono text-3xl font-black tracking-tight text-white tabular-nums"
          >
            {formatLakhs(state.currentBidLakhs, { compact: true })}
          </motion.div>

          {leadingMeta && state.currentBidderId ? (
            <div className="mt-1.5 flex items-center gap-1.5 rounded-full border border-white/15 bg-slate-900/95 px-2.5 py-0.5 shadow">
              <TeamCrest teamId={state.currentBidderId} size="xs" />
              <span className="font-display text-[11px] font-bold uppercase tracking-wider text-amber-300">
                Leading
              </span>
            </div>
          ) : (
            <span className="mt-1.5 text-[11px] font-semibold text-slate-400">
              Awaiting Paddle
            </span>
          )}

          {/* Countdown seconds */}
          <div
            className={`mt-2 inline-flex items-center gap-1 font-mono text-sm font-extrabold tabular-nums ${
              isDanger ? 'text-red-400' : 'text-sky-300'
            }`}
          >
            {state.isPaused ? (
              <span className="inline-flex items-center gap-1 text-amber-300">
                <PauseCircle className="h-3.5 w-3.5" /> PAUSED
              </span>
            ) : (
              <span>{secondsDisplay}s</span>
            )}
          </div>
        </div>
      </motion.div>

      {/* Broadcast phase / Bidding War callout */}
      <div className="mt-2.5 flex h-6 items-center gap-2">
        <AnimatePresence mode="wait">
          {state.phase === 'GOING_ONCE' && (
            <motion.div
              key="once"
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="inline-flex items-center gap-1.5 rounded-full border border-red-500/50 bg-red-500/20 px-3 py-0.5 text-xs font-bold uppercase tracking-widest text-red-200"
            >
              <Gavel className="h-3.5 w-3.5" />
              Going Once…
            </motion.div>
          )}
          {state.phase === 'GOING_TWICE' && (
            <motion.div
              key="twice"
              initial={{ opacity: 0, scale: 0.92 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              className="inline-flex items-center gap-1.5 rounded-full border border-red-400 bg-red-600/35 px-3.5 py-0.5 text-xs font-extrabold uppercase tracking-widest text-white shadow-lg shadow-red-600/35"
            >
              <Gavel className="h-3.5 w-3.5 animate-bounce" />
              Going Twice!
            </motion.div>
          )}
          {state.phase === 'BIDDING' && isBiddingWar && (
            <motion.div
              key="war"
              initial={{ opacity: 0, scale: 0.92 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              className="inline-flex items-center gap-1 rounded-full border border-amber-400/50 bg-amber-500/20 px-3 py-0.5 text-[11px] font-extrabold uppercase tracking-widest text-amber-300"
            >
              <Flame className="h-3.5 w-3.5 text-orange-400" />
              Bidding War ({state.bidHistory.length} bids)
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
