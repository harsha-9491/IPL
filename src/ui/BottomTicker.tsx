'use client';

import React from 'react';
import { Flame, Sparkles } from 'lucide-react';
import { FRANCHISE_BY_ID } from '@/engine/constants';
import { formatLakhs } from '@/engine/format';
import type { AuctionState } from '@/engine/types';

export function BottomTicker({ state }: { state: AuctionState }) {
  const sold = state.soldLedger;

  const mostExpensive = [...sold].sort((a, b) => b.priceLakhs - a.priceLakhs)[0] ?? null;
  const mostExpensivePlayer = mostExpensive ? state.playersById[mostExpensive.playerId] : null;

  const biggestSteal =
    [...sold]
      .map((s) => {
        const p = state.playersById[s.playerId];
        return {
          record: s,
          player: p,
          surplus: p ? p.aiValuationLakhs - s.priceLakhs : 0,
        };
      })
      .sort((a, b) => b.surplus - a.surplus)[0] ?? null;

  const tickerContent = (
    <div className="flex items-center gap-6 px-4 py-2 text-xs">
      <span className="inline-flex items-center gap-1.5 font-display text-xs font-bold uppercase tracking-widest text-amber-400">
        <Flame className="h-3.5 w-3.5" />
        MOST EXPENSIVE:
        <span className="font-mono text-white tabular-nums">
          {mostExpensive && mostExpensivePlayer
            ? `${mostExpensivePlayer.shortName} · ${formatLakhs(mostExpensive.priceLakhs, { compact: true })} (${mostExpensive.teamId})`
            : 'Awaiting First Sale'}
        </span>
      </span>

      <span className="text-slate-600">|</span>

      <span className="inline-flex items-center gap-1.5 font-display text-xs font-bold uppercase tracking-widest text-emerald-400">
        <Sparkles className="h-3.5 w-3.5" />
        BIGGEST STEAL:
        <span className="font-mono text-white tabular-nums">
          {biggestSteal && biggestSteal.player && biggestSteal.surplus > 0
            ? `${biggestSteal.player.shortName} · ${formatLakhs(biggestSteal.record.priceLakhs, { compact: true })} (${biggestSteal.record.teamId})`
            : 'Scouting Value'}
        </span>
      </span>

      <span className="text-slate-600">|</span>

      {Object.values(state.franchises).map((team) => {
        const meta = FRANCHISE_BY_ID[team.id];
        return (
          <span key={team.id} className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <span
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: meta.primaryColor }}
            />
            <span className="font-display font-bold tracking-wider text-slate-200">
              {meta.shortName}
            </span>
            <span className="font-mono font-bold text-amber-300 tabular-nums">
              {formatLakhs(team.purseLakhs, { compact: true })}
            </span>
            <span className="font-mono text-[11px] text-slate-400 tabular-nums">
              ({team.roster.length}/25)
            </span>
          </span>
        );
      })}
    </div>
  );

  return (
    <div
      aria-label="Live Franchise Purse and Auction Leaders Ticker"
      className="fixed inset-x-0 bottom-0 z-20 hidden overflow-hidden border-t border-white/10 bg-slate-950/95 backdrop-blur-md sm:block"
    >
      <div className="animate-ticker">
        {tickerContent}
        <div aria-hidden="true">{tickerContent}</div>
      </div>
    </div>
  );
}
