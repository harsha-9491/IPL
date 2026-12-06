'use client';

import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Bot,
  Clock,
  Flame,
  Globe,
  KeyRound,
  Play,
  ShieldCheck,
  Sparkles,
  Trophy,
  Users,
  Zap,
} from 'lucide-react';
import { AUCTION_CAP_LAKHS, FRANCHISE_CONFIGS } from '@/engine/constants';
import { formatLakhs } from '@/engine/format';
import type { AuctionPresetMode } from '@/engine/types';
import type { FranchiseId, Player } from '@/lib/schemas/player';
import { useAuction } from '@/store/AuctionContext';
import { TeamCrest } from './TeamCrest';
import { PlayerPortrait } from './PlayerPortrait';

export function LobbyScreen({
  totalPoolCount,
  retainedCount,
  featuredPlayers,
}: {
  totalPoolCount: number;
  retainedCount: number;
  featuredPlayers: Player[];
}) {
  const {
    displayName,
    setDisplayName,
    publicRooms,
    createRoom,
    joinRoomByCode,
    joinPublicRoom,
  } = useAuction();

  const [selectedPreset, setSelectedPreset] = useState<AuctionPresetMode>('IPL_2027');
  const [selectedTeam, setSelectedTeam] = useState<FranchiseId>('CSK');
  const [rtmEnabled, setRtmEnabled] = useState<boolean>(false);
  const [joinCodeInput, setJoinCodeInput] = useState<string>('');
  const [spotlightIdx, setSpotlightIdx] = useState<number>(0);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const roomParam = params.get('room');
    if (roomParam && roomParam.trim()) {
      setJoinCodeInput(roomParam.trim().toUpperCase());
    }
  }, []);

  useEffect(() => {
    if (featuredPlayers.length <= 1) return;
    const timer = setInterval(() => {
      setSpotlightIdx((idx) => (idx + 1) % featuredPlayers.length);
    }, 3800);
    return () => clearInterval(timer);
  }, [featuredPlayers.length]);

  const handlePresetChange = (preset: AuctionPresetMode) => {
    setSelectedPreset(preset);
    setRtmEnabled(preset === 'ALL_STARS');
  };

  const spotlight = featuredPlayers[spotlightIdx] ?? null;

  return (
    <div className="relative min-h-[calc(100vh-64px)] overflow-hidden pb-16">
      {/* Stadium Floodlight Beams */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 h-[420px] bg-[radial-gradient(ellipse_65%_55%_at_50%_0%,rgba(245,158,11,0.14),transparent_70%)]"
      />

      <main className="relative z-10 mx-auto max-w-7xl px-4 pt-6 sm:px-6">
        {/* Broadcast Pre-Show Hero + Rotating Holographic Spotlight */}
        <section className="glass-panel-gold relative mb-6 overflow-hidden rounded-3xl p-6 sm:p-8">
          <div className="holo-sheen pointer-events-none absolute inset-0 opacity-35" />

          <div className="relative z-10 grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
            {/* Left: Command Headline & Instant Start */}
            <div className="lg:col-span-7">
              <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-amber-400/45 bg-amber-500/15 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.2em] text-amber-300">
                <Trophy className="h-3.5 w-3.5" />
                TATA IPL 2027 · BROADCAST DRAFT ENGINE
              </div>

              <h1 className="font-display text-4xl font-extrabold uppercase leading-[0.95] tracking-wide text-white sm:text-5xl lg:text-6xl">
                Command The{' '}
                <span className="bg-gradient-to-r from-amber-300 via-amber-400 to-orange-400 bg-clip-text text-transparent">
                  Auction Floor
                </span>
              </h1>

              <p className="mt-3 max-w-xl text-sm leading-relaxed text-slate-300">
                Step under the stadium lights as Franchise Director. Real Cricsheet ball-by-ball
                phase analytics, live Web Speech auctioneer calls, synthesized gavel slams, and 9
                personality-driven AI rivals.
              </p>

              {/* Key Telemetry Metrics */}
              <div className="mt-4 flex flex-wrap items-center gap-2.5">
                <MetricPill label="2027 Pool" value={`${totalPoolCount} Players`} />
                <MetricPill label="Retained" value={`${retainedCount} Stars`} />
                <MetricPill label="League Purse" value="₹297.95 Cr" accent />
                <MetricPill label="Vacant Slots" value="66 (25 OS)" />
              </div>

              {/* Inline Director Name + Quick Launch Action */}
              <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
                <div className="relative flex-1">
                  <label htmlFor="gm-display-name" className="sr-only">
                    Franchise Director Name
                  </label>
                  <input
                    id="gm-display-name"
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Your GM Name (No login)"
                    maxLength={24}
                    className="w-full rounded-xl border border-white/15 bg-slate-950/90 px-4 py-3.5 text-sm font-semibold text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-400/40"
                  />
                  <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 rounded bg-slate-800 px-2 py-0.5 text-[10px] font-bold uppercase text-slate-400">
                    GM Tag
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    createRoom({
                      roomMode: 'SOLO',
                      presetMode: selectedPreset,
                      preferredTeam: selectedTeam,
                      rtmEnabled,
                    })
                  }
                  className="inline-flex items-center justify-center gap-2.5 rounded-xl bg-gradient-to-r from-amber-300 via-amber-400 to-orange-500 px-6 py-3.5 font-display text-lg font-extrabold uppercase tracking-wider text-slate-950 shadow-[0_0_32px_rgba(245,158,11,0.4)] transition hover:brightness-110 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
                >
                  <Play className="h-5 w-5 fill-current" />
                  Enter War Room ({selectedTeam})
                </button>
              </div>
            </div>

            {/* Right: Live Rotating Marquee Spotlight Card */}
            <div className="lg:col-span-5">
              {spotlight && (
                <div className="relative">
                  <div className="mb-2 flex items-center justify-between px-1 text-[11px] font-bold uppercase tracking-widest text-amber-300/90">
                    <span className="inline-flex items-center gap-1.5">
                      <Flame className="h-3.5 w-3.5 text-orange-400" />
                      Marquee Scouting Preview
                    </span>
                    <span className="font-mono text-slate-400">
                      {spotlightIdx + 1}/{featuredPlayers.length}
                    </span>
                  </div>

                  <AnimatePresence mode="wait">
                    <motion.div
                      key={spotlight.id}
                      initial={{ opacity: 0, y: 8, scale: 0.98 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: -8, scale: 0.98 }}
                      transition={{ duration: 0.25 }}
                      className="relative overflow-hidden rounded-2xl border border-amber-400/40 bg-gradient-to-br from-slate-900/95 via-[#0d1730] to-slate-950 p-5 shadow-2xl"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3.5">
                          <PlayerPortrait player={spotlight} size="md" showCountryBadge={false} />
                          <div>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="rounded bg-amber-400/20 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-amber-300">
                                {spotlight.role}
                              </span>
                              {spotlight.isOverseas && (
                                <span className="inline-flex items-center gap-1 rounded bg-sky-500/20 px-1.5 py-0.5 text-[10px] font-bold uppercase text-sky-200">
                                  <Globe className="h-2.5 w-2.5" />
                                  OS
                                </span>
                              )}
                              {spotlight.retainedTeam && (
                                <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 font-mono text-[10px] font-bold text-emerald-300">
                                  RET {spotlight.retainedTeam}
                                </span>
                              )}
                            </div>
                            <h2 className="mt-1 font-display text-2xl font-extrabold tracking-wide text-white">
                              {spotlight.name}
                            </h2>
                            <p className="text-xs text-slate-400">
                              {spotlight.nationality} •{' '}
                              {spotlight.battingStyle ?? spotlight.bowlingStyle ?? 'IPL Icon'}
                            </p>
                          </div>
                        </div>

                        <div className="rounded-xl border border-amber-400/40 bg-slate-950/90 px-2.5 py-1.5 text-center">
                          <div className="text-[9px] font-bold uppercase tracking-widest text-slate-400">
                            OVR
                          </div>
                          <div className="font-mono text-xl font-black text-amber-300 tabular-nums">
                            {spotlight.rating}
                          </div>
                        </div>
                      </div>

                      <div className="mt-4 grid grid-cols-3 gap-2">
                        <div className="rounded-xl border border-white/10 bg-slate-950/70 p-2 text-center">
                          <div className="text-[10px] uppercase text-slate-400">Matches</div>
                          <div className="font-mono text-sm font-bold text-white tabular-nums">
                            {spotlight.stats.matches}
                          </div>
                        </div>
                        <div className="rounded-xl border border-white/10 bg-slate-950/70 p-2 text-center">
                          <div className="text-[10px] uppercase text-slate-400">
                            {spotlight.stats.wickets > 35 && spotlight.stats.runs < 500
                              ? 'Wickets'
                              : 'Runs'}
                          </div>
                          <div className="font-mono text-sm font-bold text-white tabular-nums">
                            {spotlight.stats.wickets > 35 && spotlight.stats.runs < 500
                              ? spotlight.stats.wickets
                              : spotlight.stats.runs}
                          </div>
                        </div>
                        <div className="rounded-xl border border-white/10 bg-slate-950/70 p-2 text-center">
                          <div className="text-[10px] uppercase text-slate-400">
                            {spotlight.retainedPriceLakhs ? 'Retained' : 'Base'}
                          </div>
                          <div className="font-mono text-sm font-bold text-amber-300 tabular-nums">
                            {formatLakhs(
                              spotlight.retainedPriceLakhs ?? spotlight.basePriceLakhs,
                              { compact: true },
                            )}
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  </AnimatePresence>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Section 2: Franchise Picker & Preset Rules */}
        <section className="glass-panel mb-6 rounded-3xl p-5 sm:p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-xl font-bold uppercase tracking-wider text-white">
                1. Choose Auction Preset &amp; Claim Franchise
              </h2>
              <p className="text-xs text-slate-400">
                Inspect remaining purse, vacant slots, and pick your crest before entering a room.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-xl border border-white/10 bg-slate-950/80 p-1">
                <button
                  type="button"
                  onClick={() => handlePresetChange('IPL_2027')}
                  className={`rounded-lg px-3.5 py-1.5 text-xs font-bold uppercase tracking-wider transition ${
                    selectedPreset === 'IPL_2027'
                      ? 'bg-amber-500 text-slate-950 shadow'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  2027 Mini-Auction
                </button>
                <button
                  type="button"
                  onClick={() => handlePresetChange('ALL_STARS')}
                  className={`rounded-lg px-3.5 py-1.5 text-xs font-bold uppercase tracking-wider transition ${
                    selectedPreset === 'ALL_STARS'
                      ? 'bg-sky-400 text-slate-950 shadow'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  All-Stars ₹130 Cr
                </button>
              </div>

              <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-white/15 bg-slate-950/75 px-3 py-2 text-xs font-semibold text-slate-200">
                <input
                  type="checkbox"
                  checked={rtmEnabled}
                  onChange={(e) => setRtmEnabled(e.target.checked)}
                  className="h-4 w-4 accent-amber-500"
                />
                <span>RTM {rtmEnabled ? 'ON' : 'OFF'}</span>
              </label>
            </div>
          </div>

          {/* 10 Franchise Grid with Vector Crests & Purse Meters */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            {FRANCHISE_CONFIGS.map((f) => {
              const isSelected = selectedTeam === f.id;
              const startPurse = selectedPreset === 'IPL_2027' ? f.modeAPurseLakhs : AUCTION_CAP_LAKHS;
              const purseRatio = Math.round((startPurse / AUCTION_CAP_LAKHS) * 100);
              const slotsText =
                selectedPreset === 'IPL_2027'
                  ? `${f.modeAOpenSlots} open · ${f.modeAOpenOverseas} OS`
                  : '25 open · 8 OS';

              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setSelectedTeam(f.id)}
                  style={
                    isSelected
                      ? {
                          borderColor: f.primaryColor,
                          boxShadow: `0 0 26px ${f.glowColor}`,
                        }
                      : undefined
                  }
                  className={`group relative flex flex-col justify-between rounded-2xl border p-3.5 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                    isSelected
                      ? 'bg-slate-900/95'
                      : 'border-white/10 bg-slate-950/60 hover:-translate-y-0.5 hover:border-white/25 hover:bg-slate-900/80'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <TeamCrest teamId={f.id} size="md" />
                    {isSelected ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-300">
                        <ShieldCheck className="h-3 w-3" />
                        Picked
                      </span>
                    ) : (
                      <span className="font-mono text-[10px] text-slate-500">{f.city}</span>
                    )}
                  </div>

                  <div className="mt-2.5 truncate font-display text-sm font-bold tracking-wide text-white">
                    {f.name}
                  </div>

                  <div className="mt-1 flex items-baseline justify-between">
                    <span className="font-mono text-sm font-extrabold text-amber-300 tabular-nums">
                      {formatLakhs(startPurse, { compact: true })}
                    </span>
                    <span className="font-mono text-[10px] text-slate-400 tabular-nums">
                      {slotsText}
                    </span>
                  </div>

                  {/* Purse Availability Meter */}
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-800">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${purseRatio}%`,
                        backgroundColor: f.primaryColor,
                      }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Section 3: 3 Game Mode Command Decks */}
        <section className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          {/* Solo vs Smart AI */}
          <div className="glass-panel flex flex-col justify-between rounded-3xl border-t-2 border-t-amber-400/70 p-6">
            <div>
              <div className="mb-3 flex items-center justify-between">
                <div className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-500/20 text-amber-300 ring-1 ring-amber-400/30">
                  <Bot className="h-5 w-5" />
                </div>
                <span className="rounded-full border border-amber-400/30 bg-amber-500/10 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase text-amber-300">
                  Instant Start
                </span>
              </div>
              <h3 className="font-display text-2xl font-bold uppercase tracking-wide text-white">
                Solo vs Smart AI
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-slate-300">
                Face 9 personality-driven AI bots (Aggressive, Value Hunter, Balanced, Star
                Chaser) with dynamic role scarcity, overseas caps, and human-like bid pacing.
              </p>
            </div>

            <button
              type="button"
              onClick={() =>
                createRoom({
                  roomMode: 'SOLO',
                  presetMode: selectedPreset,
                  preferredTeam: selectedTeam,
                  rtmEnabled,
                })
              }
              className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-300 via-amber-400 to-orange-500 px-5 py-3.5 font-display text-lg font-extrabold uppercase tracking-wider text-slate-950 shadow-lg shadow-amber-500/25 transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              <Play className="h-5 w-5 fill-current" />
              Launch Solo Auction
            </button>
          </div>

          {/* Private Friends Room */}
          <div className="glass-panel flex flex-col justify-between rounded-3xl border-t-2 border-t-purple-400/70 p-6">
            <div>
              <div className="mb-3 flex items-center justify-between">
                <div className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-purple-500/20 text-purple-300 ring-1 ring-purple-400/30">
                  <KeyRound className="h-5 w-5" />
                </div>
                <span className="rounded-full border border-purple-400/30 bg-purple-500/10 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase text-purple-300">
                  2–10 Players
                </span>
              </div>
              <h3 className="font-display text-2xl font-bold uppercase tracking-wide text-white">
                Private Friends Room
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-slate-300">
                Create a private lobby with a 6-character code (e.g.{' '}
                <code className="font-mono text-amber-300">IPL-9042</code>) &amp; shareable invite
                URL. Host controls RTM, pause/resume, speed, and Accelerated Round.
              </p>

              <div className="mt-4 flex gap-2">
                <input
                  type="text"
                  value={joinCodeInput}
                  onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                  placeholder="Room code (IPL-9042)"
                  className="min-w-0 flex-1 rounded-xl border border-white/15 bg-slate-950 px-3 py-2.5 font-mono text-xs font-bold uppercase text-white placeholder:text-slate-500 focus:border-purple-400 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => joinRoomByCode(joinCodeInput || 'IPL-9042')}
                  className="rounded-xl border border-purple-400/40 bg-purple-500/20 px-4 py-2 font-display text-xs font-bold uppercase tracking-wider text-purple-200 transition hover:bg-purple-500/35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                >
                  Join
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={() =>
                createRoom({
                  roomMode: 'PRIVATE',
                  presetMode: selectedPreset,
                  preferredTeam: selectedTeam,
                  rtmEnabled,
                })
              }
              className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-purple-400/50 bg-gradient-to-r from-purple-600/80 to-indigo-600/80 px-5 py-3.5 font-display text-lg font-extrabold uppercase tracking-wider text-white shadow-lg shadow-purple-600/20 transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              <Sparkles className="h-5 w-5" />
              Create Private Room
            </button>
          </div>

          {/* Public Quick Join */}
          <div className="glass-panel flex flex-col justify-between rounded-3xl border-t-2 border-t-sky-400/70 p-6">
            <div>
              <div className="mb-3 flex items-center justify-between">
                <div className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-sky-500/20 text-sky-300 ring-1 ring-sky-400/30">
                  <Users className="h-5 w-5" />
                </div>
                <span className="rounded-full border border-emerald-500/35 bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                  AI Co-Pilot Active
                </span>
              </div>
              <h3 className="font-display text-2xl font-bold uppercase tracking-wide text-white">
                Public Quick Join
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
                30s auto-start begins once 4+ humans join. Miss 2 consecutive turns and AI Co-Pilot
                bids seamlessly until you return.
              </p>

              <div className="mt-3 space-y-2">
                {publicRooms.map((room) => (
                  <button
                    key={room.id}
                    type="button"
                    onClick={() => joinPublicRoom(room.id)}
                    className="flex w-full items-center justify-between rounded-xl border border-white/10 bg-slate-950/80 px-3 py-2.5 text-left transition hover:border-sky-400/50 hover:bg-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                  >
                    <div className="min-w-0 pr-2">
                      <div className="truncate text-xs font-bold text-white">{room.title}</div>
                      <div className="mt-0.5 flex items-center gap-2 font-mono text-[11px] text-slate-400 tabular-nums">
                        <span className="text-sky-300">
                          {room.joinedHumans}/{room.maxTeams} Joined
                        </span>
                        <span>•</span>
                        <span className="inline-flex items-center gap-1 text-amber-300">
                          <Clock className="h-3 w-3" />
                          {room.startsInSec !== null
                            ? `Starts in ${room.startsInSec}s`
                            : 'Needs 1 more'}
                        </span>
                      </div>
                    </div>
                    <span className="rounded-lg bg-sky-500/20 px-2.5 py-1 font-display text-xs font-bold uppercase tracking-wider text-sky-200">
                      Join
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={() => joinPublicRoom(publicRooms[0]?.id ?? 'pub-mumbai-warroom')}
              className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-sky-400 to-blue-600 px-5 py-3.5 font-display text-lg font-extrabold uppercase tracking-wider text-slate-950 shadow-lg shadow-sky-500/25 transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              <Zap className="h-5 w-5 fill-current" />
              Quick Join Live Room
            </button>
          </div>
        </section>
      </main>
    </div>
  );
}

function MetricPill({
  label,
  value,
  accent = false,
}: {
  label: string;
  value: string;
  accent?: boolean;
}) {
  return (
    <div className="rounded-xl border border-white/10 bg-slate-950/75 px-3 py-1.5 text-xs">
      <span className="text-slate-400">{label}: </span>
      <strong className={`font-mono tabular-nums ${accent ? 'text-amber-300' : 'text-white'}`}>
        {value}
      </strong>
    </div>
  );
}
