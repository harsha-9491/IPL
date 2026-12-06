'use client';

import React, { useState } from 'react';
import { Bot, Check, Clock, Copy, Crown, Play, UserCheck, UserPlus } from 'lucide-react';
import { FRANCHISE_BY_ID } from '@/engine/constants';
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

export function RoomLobbyWait({ state }: { state: AuctionState }) {
  const { dispatch, displayName, publicRooms, simulatePeerJoin } = useAuction();
  const [copiedUrl, setCopiedUrl] = useState(false);

  const activePublicListing = publicRooms.find((r) => r.code === state.roomCode);
  const isHost = state.localTeamId === state.hostTeamId || state.roomMode === 'PRIVATE';

  const inviteUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/?room=${encodeURIComponent(state.roomCode)}&mode=${state.mode}`
      : `?room=${state.roomCode}`;

  const handleCopyInvite = () => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(inviteUrl);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2000);
    }
  };

  const handleSimulateFriend = () => {
    const botTeam = Object.values(state.franchises).find(
      (f) => f.id !== state.localTeamId && f.controllerName.endsWith('AI'),
    );
    if (botTeam) {
      simulatePeerJoin(botTeam.id, `Friend_${botTeam.shortName}`);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="glass-panel rounded-3xl p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/10 pb-6">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-amber-400/40 bg-amber-500/15 px-3 py-1 font-mono text-xs font-bold text-amber-300">
              {state.roomMode === 'PRIVATE' ? 'PRIVATE FRIENDS ROOM' : 'PUBLIC QUICK JOIN ARENA'} •{' '}
              {state.roomCode}
            </div>
            <h1 className="mt-3 font-display text-3xl font-extrabold uppercase tracking-wide text-white sm:text-4xl">
              {state.mode === 'IPL_2027'
                ? 'IPL 2027 Mini-Auction Lobby'
                : 'All-Stars Mega Auction Lobby'}
            </h1>
            <p className="mt-1 text-sm text-slate-300">
              Claim any franchise below. As Room Host, you can switch auction preset, toggle RTM,
              set clock speed, and configure AI/Human controllers across all 10 teams.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyInvite}
              className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-slate-900 px-4 py-2.5 text-xs font-bold text-slate-200 transition hover:border-amber-400/50 hover:text-amber-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              {copiedUrl ? (
                <>
                  <Check className="h-4 w-4 text-emerald-400" />
                  Invite URL Copied!
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" />
                  Copy Invite URL
                </>
              )}
            </button>

            {state.roomMode === 'PRIVATE' && (
              <button
                type="button"
                onClick={handleSimulateFriend}
                className="inline-flex items-center gap-1.5 rounded-xl border border-purple-400/40 bg-purple-500/15 px-3.5 py-2.5 text-xs font-bold text-purple-200 transition hover:bg-purple-500/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
              >
                <UserPlus className="h-4 w-4" />
                Simulate Friend Claim
              </button>
            )}
          </div>
        </div>

        {/* Public auto-start banner */}
        {state.roomMode === 'PUBLIC' && activePublicListing && (
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-sky-400/35 bg-sky-500/10 px-4 py-3 text-sm">
            <div className="flex items-center gap-2.5 text-sky-100">
              <Clock className="h-5 w-5 text-sky-400" />
              <span>
                <strong>
                  {activePublicListing.joinedHumans}/{activePublicListing.maxTeams} Humans Joined
                </strong>{' '}
                •{' '}
                {activePublicListing.startsInSec !== null
                  ? `Auto-starting in ${activePublicListing.startsInSec}s (Bots fill remaining seats)`
                  : 'Waiting for 4+ humans for 30s auto-start countdown'}
              </span>
            </div>
            <span className="rounded-lg bg-emerald-500/20 px-2.5 py-1 text-xs font-bold text-emerald-300">
              AI Co-Pilot Enabled
            </span>
          </div>
        )}

        {/* Full Host Controls Bar */}
        {isHost && (
          <div className="mt-5 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-amber-400/30 bg-slate-950/75 p-4">
            <div className="flex flex-wrap items-center gap-4 text-xs">
              <span className="inline-flex items-center gap-1.5 font-display text-sm font-bold uppercase tracking-wider text-amber-300">
                <Crown className="h-4 w-4" />
                Host Controls
              </span>

              {/* Preset Switcher */}
              <div className="inline-flex rounded-lg border border-white/10 bg-slate-900 p-0.5">
                <button
                  type="button"
                  onClick={() => dispatch({ type: 'SET_PRESET', mode: 'IPL_2027' })}
                  className={`rounded-md px-2.5 py-1 font-bold ${
                    state.mode === 'IPL_2027'
                      ? 'bg-amber-500 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  2027 Mini
                </button>
                <button
                  type="button"
                  onClick={() => dispatch({ type: 'SET_PRESET', mode: 'ALL_STARS' })}
                  className={`rounded-md px-2.5 py-1 font-bold ${
                    state.mode === 'ALL_STARS'
                      ? 'bg-sky-400 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  All-Stars ₹130Cr
                </button>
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
                RTM {state.settings.rtmEnabled ? 'ON' : 'OFF'}
              </label>

              <div className="flex items-center gap-1">
                <span className="text-slate-400">Speed:</span>
                {([1, 2, 3] as const).map((sp) => (
                  <button
                    key={sp}
                    type="button"
                    onClick={() => dispatch({ type: 'SET_SPEED', speedMultiplier: sp })}
                    className={`rounded px-2 py-1 font-mono font-bold ${
                      state.settings.speedMultiplier === sp
                        ? 'bg-amber-500 text-slate-950'
                        : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    {sp}x
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={() => dispatch({ type: 'START_AUCTION', nowMs: Date.now() })}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-400 to-teal-500 px-6 py-3 font-display text-lg font-extrabold uppercase tracking-wider text-slate-950 shadow-xl transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              <Play className="h-5 w-5 fill-current" />
              Start 10-Team Auction
            </button>
          </div>
        )}

        {/* 10 Franchises Claim & Host Configuration Grid */}
        <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {Object.values(state.franchises).map((team) => {
            const meta = FRANCHISE_BY_ID[team.id];
            const isYours = state.localTeamId === team.id;

            return (
              <div
                key={team.id}
                style={
                  isYours
                    ? {
                        borderColor: meta.primaryColor,
                        boxShadow: `0 0 24px ${meta.glowColor}`,
                      }
                    : undefined
                }
                className={`flex flex-col justify-between rounded-2xl border p-4 ${
                  isYours
                    ? 'bg-slate-900/95'
                    : 'border-white/10 bg-slate-950/65'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between">
                    <TeamCrest teamId={team.id} size="md" />
                    {isYours ? (
                      <span className="inline-flex items-center gap-1 rounded bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                        <UserCheck className="h-3 w-3" />
                        YOU
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                        <Bot className="h-3.5 w-3.5" />
                        {team.controllerName}
                      </span>
                    )}
                  </div>
                  <div className="mt-2 font-display text-base font-bold text-white">
                    {meta.name}
                  </div>
                  <div className="mt-1 font-mono text-sm font-bold text-amber-300 tabular-nums">
                    {formatLakhs(team.purseLakhs)}
                  </div>
                  <div className="font-mono text-[11px] text-slate-400 tabular-nums">
                    Retained: {team.roster.length} • OS: {team.overseasCount}/8
                  </div>

                  {isHost && !isYours && (
                    <div className="mt-2.5 space-y-1.5 border-t border-white/10 pt-2">
                      <select
                        aria-label={`${team.shortName} Bot Personality`}
                        value={team.personality}
                        onChange={(e) =>
                          dispatch({
                            type: 'CONFIGURE_TEAM',
                            teamId: team.id,
                            personality: e.target.value as BotPersonality,
                          })
                        }
                        className="w-full rounded-lg border border-white/10 bg-slate-900 px-2 py-1 text-[11px] text-slate-200 focus:border-amber-400 focus:outline-none"
                      >
                        {PERSONALITIES.map((per) => (
                          <option key={per.id} value={per.id}>
                            AI: {per.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>

                {!isYours && (
                  <button
                    type="button"
                    onClick={() => {
                      if (state.localTeamId) {
                        dispatch({ type: 'RELEASE_FRANCHISE', teamId: state.localTeamId });
                      }
                      dispatch({
                        type: 'CLAIM_FRANCHISE',
                        teamId: team.id,
                        playerName: displayName,
                      });
                    }}
                    className="mt-3 w-full rounded-lg border border-white/15 bg-slate-800/80 py-1.5 text-xs font-bold text-slate-200 transition hover:border-amber-400/50 hover:text-amber-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                  >
                    Claim {meta.shortName}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
