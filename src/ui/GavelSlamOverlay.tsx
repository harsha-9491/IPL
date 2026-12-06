'use client';

import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Gavel } from 'lucide-react';
import { FRANCHISE_BY_ID } from '@/engine/constants';
import { formatLakhs } from '@/engine/format';
import type { AuctionState } from '@/engine/types';
import { PlayerPortrait } from './PlayerPortrait';

export function GavelSlamOverlay({ state }: { state: AuctionState }) {
  const result = state.lastHammerResult;
  const isVisible = state.phase === 'HAMMER' && result !== null;
  const player = result ? state.playersById[result.playerId] : null;
  const winningTeam = result?.teamId ? FRANCHISE_BY_ID[result.teamId] : null;

  return (
    <AnimatePresence>
      {isVisible && result && player && (
        <motion.div
          key={`gavel-${result.playerId}-${result.timestampMs}`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-sm"
        >
          <motion.div
            initial={{ scale: 2.3, rotate: -14, opacity: 0 }}
            animate={{ scale: 1, rotate: -4, opacity: 1 }}
            exit={{ scale: 0.9, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 420, damping: 24 }}
            style={
              result.status === 'SOLD' && winningTeam
                ? {
                    boxShadow: `0 0 80px ${winningTeam.glowColor}, 0 25px 60px rgba(0,0,0,0.85)`,
                  }
                : undefined
            }
            className={`relative mx-4 max-w-md rounded-2xl border-4 px-8 py-6 text-center shadow-2xl ${
              result.status === 'SOLD'
                ? 'border-amber-400 bg-gradient-to-br from-emerald-950/95 via-slate-900/95 to-amber-950/95'
                : 'border-slate-500/70 bg-slate-900/95'
            }`}
          >
            {/* Player portrait + wooden gavel crest */}
            <div className="mx-auto mb-3 flex items-center justify-center gap-3">
              <PlayerPortrait player={player} size="md" showCountryBadge={false} />
              <div className="flex h-14 w-14 items-center justify-center rounded-full border-2 border-amber-500/60 bg-gradient-to-br from-amber-700 to-amber-950 shadow-lg">
                <Gavel className="h-7 w-7 text-amber-200" />
              </div>
            </div>

            <div
              className={`font-display text-5xl font-black uppercase tracking-[0.18em] sm:text-6xl ${
                result.status === 'SOLD'
                  ? 'bg-gradient-to-r from-emerald-300 via-amber-300 to-emerald-300 bg-clip-text text-transparent'
                  : 'text-slate-400'
              }`}
            >
              {result.status === 'SOLD' ? 'SOLD!' : 'UNSOLD'}
            </div>

            <div className="mt-2 font-display text-2xl font-bold text-white">
              {player.name}
            </div>

            {result.status === 'SOLD' && winningTeam ? (
              <div className="mt-3 flex flex-col items-center gap-1.5">
                <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-black/40 px-4 py-1">
                  <span
                    className="h-3 w-3 rounded-full"
                    style={{ backgroundColor: winningTeam.primaryColor }}
                  />
                  <span className="font-display text-base font-bold tracking-wider text-white">
                    {winningTeam.name}
                  </span>
                  {result.rtmUsed && (
                    <span className="rounded bg-purple-500/30 px-1.5 py-0.5 text-[10px] font-bold text-purple-200">
                      RTM
                    </span>
                  )}
                </div>
                <div className="font-mono text-2xl font-extrabold text-amber-300 tabular-nums">
                  {formatLakhs(result.priceLakhs)}
                </div>
              </div>
            ) : (
              <div className="mt-2 text-sm text-slate-400">
                Moves to Accelerated Round Pool (Set 8)
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
