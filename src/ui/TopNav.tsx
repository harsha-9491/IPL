'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Check,
  Copy,
  Crown,
  Database,
  FastForward,
  LogOut,
  Mic,
  MicOff,
  Pause,
  Play,
  Radio,
  ShieldAlert,
  SlidersHorizontal,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
  Zap,
} from 'lucide-react';
import { audioController } from '@/audio/AudioController';
import { SET_LABELS } from '@/engine/constants';
import { useAuction } from '@/store/AuctionContext';
import { HostControlDrawer } from './HostControlDrawer';

export function TopNav() {
  const { state, audioSettings, unlockAudio, dispatch, leaveRoom } = useAuction();
  const [showMixer, setShowMixer] = useState(false);
  const [showHostDrawer, setShowHostDrawer] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  const isHost = state
    ? state.localTeamId === state.hostTeamId ||
      state.roomMode === 'SOLO' ||
      state.roomMode === 'PRIVATE'
    : false;
  const localTeam = state?.localTeamId ? state.franchises[state.localTeamId] : null;
  const setMeta = state ? SET_LABELS[state.currentSet] : null;

  const handleCopyInvite = () => {
    if (!state) return;
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const url = `${origin}/?room=${encodeURIComponent(state.roomCode)}&mode=${state.mode}`;
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(url);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    }
  };

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#060B19]/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-2 px-3 py-2.5 sm:px-5">
          {/* Left: Broadcast Brand + Live Status */}
          <div className="flex items-center gap-3">
            <Link
              href="/"
              onClick={() => {
                if (state) leaveRoom();
              }}
              className="group flex items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-amber-400 via-amber-500 to-orange-600 font-display text-lg font-bold tracking-wider text-slate-950 shadow-lg shadow-amber-500/25">
                IPL
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-display text-lg font-bold tracking-wider text-white sm:text-xl">
                    AUCTION WAR ROOM
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full border border-red-500/40 bg-red-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-widest text-red-300">
                    <Radio className="h-2.5 w-2.5 animate-pulse" />
                    {state ? 'ON AIR' : 'STUDIO'}
                  </span>
                </div>
                {state && setMeta && (
                  <div className="flex items-center gap-2 text-xs text-slate-400">
                    <span className="font-semibold text-amber-400">
                      {state.mode === 'IPL_2027' ? '2027 Mini-Auction' : 'All-Stars Mega'}
                    </span>
                    <span>•</span>
                    <span>
                      Set {state.currentSet}: {setMeta.name}
                    </span>
                  </div>
                )}
              </div>
            </Link>

            {state && (
              <button
                type="button"
                onClick={handleCopyInvite}
                title="Copy room invite link"
                className="hidden items-center gap-1.5 rounded-full border border-white/15 bg-slate-800/70 px-3 py-1 font-mono text-xs font-semibold text-amber-300 transition hover:border-amber-400/50 hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 md:inline-flex"
              >
                <span>{state.roomCode}</span>
                {copiedCode ? (
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                ) : (
                  <Copy className="h-3.5 w-3.5 text-slate-400" />
                )}
              </button>
            )}
          </div>

          {/* Right: Host Controls + Prominent Audio/Voice Toggle + Data Credits */}
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            {state && state.phase !== 'LOBBY' && state.phase !== 'COMPLETED' && (
              <>
                {state.roomMode === 'PUBLIC' && localTeam && (
                  <button
                    type="button"
                    onClick={() =>
                      dispatch({
                        type: 'SET_CONNECTION',
                        teamId: localTeam.id,
                        connected: !localTeam.isConnected,
                      })
                    }
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-1.5 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                      localTeam.isConnected
                        ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20'
                        : 'border-amber-500/40 bg-amber-500/15 text-amber-300 hover:bg-amber-500/25'
                    }`}
                    title="Simulate disconnect/reconnect to test AI Co-Pilot takeover"
                  >
                    {localTeam.isConnected ? (
                      <>
                        <Wifi className="h-3.5 w-3.5" />
                        <span className="hidden sm:inline">Live Link</span>
                      </>
                    ) : (
                      <>
                        <WifiOff className="h-3.5 w-3.5" />
                        <span>Co-Pilot On</span>
                      </>
                    )}
                  </button>
                )}

                {isHost && (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setShowHostDrawer(true)}
                      className="inline-flex items-center gap-1 rounded-lg border border-amber-400/50 bg-amber-500/20 px-2.5 py-1.5 text-xs font-bold text-amber-200 transition hover:bg-amber-500/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                      title="Open full Room Host Control Console"
                    >
                      <Crown className="h-3.5 w-3.5" />
                      <span>Host</span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        dispatch({
                          type: state.isPaused ? 'RESUME' : 'PAUSE',
                          nowMs: Date.now(),
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-slate-800/80 px-2.5 py-1.5 text-xs font-semibold text-slate-200 transition hover:border-amber-400/50 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                      title={state.isPaused ? 'Resume Auction (P)' : 'Pause Auction (P)'}
                    >
                      {state.isPaused ? (
                        <>
                          <Play className="h-3.5 w-3.5 text-emerald-400" />
                          <span className="hidden md:inline">Resume</span>
                        </>
                      ) : (
                        <>
                          <Pause className="h-3.5 w-3.5 text-amber-400" />
                          <span className="hidden md:inline">Pause</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        dispatch({
                          type: 'SET_SPEED',
                          speedMultiplier:
                            state.settings.speedMultiplier === 1
                              ? 2
                              : state.settings.speedMultiplier === 2
                                ? 3
                                : 1,
                        })
                      }
                      className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1.5 font-mono text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                        state.settings.speedMultiplier > 1
                          ? 'border-amber-400/60 bg-amber-500/20 text-amber-300'
                          : 'border-white/15 bg-slate-800/80 text-slate-300 hover:text-white'
                      }`}
                      title="Cycle clock speed (1x / 2x / 3x)"
                    >
                      <Zap className="h-3.5 w-3.5" />
                      {state.settings.speedMultiplier}x
                    </button>

                    {!state.acceleratedRoundStarted && (
                      <button
                        type="button"
                        onClick={() =>
                          dispatch({
                            type: 'TRIGGER_ACCELERATED_ROUND',
                            nowMs: Date.now(),
                          })
                        }
                        className="hidden items-center gap-1 rounded-lg border border-purple-400/35 bg-purple-500/15 px-2.5 py-1.5 text-xs font-semibold text-purple-200 transition hover:bg-purple-500/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 lg:inline-flex"
                        title="Skip straight to Set 8 Accelerated Round (2 unsold picks per franchise)"
                      >
                        <FastForward className="h-3.5 w-3.5" />
                        Accelerated
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() =>
                        dispatch({
                          type: 'END_AUCTION',
                          nowMs: Date.now(),
                        })
                      }
                      className="hidden items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 text-xs font-semibold text-rose-200 transition hover:bg-rose-500/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 xl:inline-flex"
                      title="Finish auction and declare winner"
                    >
                      <ShieldAlert className="h-3.5 w-3.5" />
                      Finish
                    </button>
                  </div>
                )}
              </>
            )}

            {/* Prominent Audio / Voice Toggle */}
            <div className="relative flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  if (!audioSettings.unlocked) {
                    unlockAudio();
                  } else {
                    audioController.toggleMute();
                  }
                }}
                aria-label={audioSettings.muted ? 'Unmute broadcast audio' : 'Mute broadcast audio'}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-bold tracking-wide transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 sm:px-3 ${
                  !audioSettings.unlocked
                    ? 'border-amber-400/60 bg-amber-500/20 text-amber-200 hover:bg-amber-500/30'
                    : audioSettings.muted
                      ? 'border-slate-700 bg-slate-800/80 text-slate-400 hover:text-white'
                      : 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
                }`}
              >
                {audioSettings.muted ? (
                  <VolumeX className="h-4 w-4" />
                ) : (
                  <Volume2 className="h-4 w-4" />
                )}
                <span className="hidden sm:inline">
                  {!audioSettings.unlocked
                    ? 'Enable Audio'
                    : audioSettings.muted
                      ? 'Muted'
                      : 'Audio Live'}
                </span>
                <span className="sm:hidden">
                  {!audioSettings.unlocked ? 'Audio' : audioSettings.muted ? 'Off' : 'Live'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  unlockAudio();
                  audioController.toggleVoice();
                }}
                aria-label={
                  audioSettings.voiceEnabled ? 'Disable voice commentary' : 'Enable voice commentary'
                }
                className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1.5 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                  audioSettings.voiceEnabled && !audioSettings.muted
                    ? 'border-sky-500/40 bg-sky-500/15 text-sky-300'
                    : 'border-white/10 bg-slate-800/80 text-slate-400'
                }`}
                title="Toggle Web Speech Auctioneer Voice"
              >
                {audioSettings.voiceEnabled && !audioSettings.muted ? (
                  <Mic className="h-3.5 w-3.5" />
                ) : (
                  <MicOff className="h-3.5 w-3.5" />
                )}
                <span className="hidden sm:inline">Voice</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  unlockAudio();
                  setShowMixer((v) => !v);
                }}
                aria-label="Open audio mixer settings"
                className="inline-flex items-center justify-center rounded-lg border border-white/10 bg-slate-800/80 p-1.5 text-slate-300 transition hover:border-white/25 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
              </button>

              {showMixer && (
                <div className="glass-panel absolute right-0 top-11 z-50 w-64 rounded-xl p-3.5 shadow-2xl">
                  <div className="mb-2.5 flex items-center justify-between">
                    <span className="font-display text-sm font-bold uppercase tracking-wider text-amber-400">
                      Broadcast Mixer
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowMixer(false)}
                      className="text-xs text-slate-400 hover:text-white"
                    >
                      Close
                    </button>
                  </div>

                  <div className="space-y-3 text-xs">
                    <label className="block">
                      <div className="mb-1 flex justify-between text-slate-300">
                        <span>Auctioneer Voice</span>
                        <span className="font-mono tabular-nums">
                          {Math.round(audioSettings.voiceVolume * 100)}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={Math.round(audioSettings.voiceVolume * 100)}
                        onChange={(e) =>
                          audioController.updateSettings({
                            voiceVolume: Number(e.target.value) / 100,
                          })
                        }
                        className="w-full accent-amber-400"
                      />
                    </label>

                    <label className="block">
                      <div className="mb-1 flex justify-between text-slate-300">
                        <span>Stadium &amp; Gavel SFX</span>
                        <span className="font-mono tabular-nums">
                          {Math.round(audioSettings.sfxVolume * 100)}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={Math.round(audioSettings.sfxVolume * 100)}
                        onChange={(e) =>
                          audioController.updateSettings({
                            sfxVolume: Number(e.target.value) / 100,
                          })
                        }
                        className="w-full accent-amber-400"
                      />
                    </label>

                    <div className="flex items-center justify-between pt-1">
                      <span className="text-slate-400">SFX Synth</span>
                      <button
                        type="button"
                        onClick={() =>
                          audioController.updateSettings({ sfxEnabled: !audioSettings.sfxEnabled })
                        }
                        className={`rounded px-2 py-0.5 font-semibold ${
                          audioSettings.sfxEnabled
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'bg-slate-800 text-slate-400'
                        }`}
                      >
                        {audioSettings.sfxEnabled ? 'ON' : 'OFF'}
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <Link
              href="/credits"
              className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-slate-800/70 px-2 py-1.5 text-xs font-semibold text-slate-300 transition hover:border-amber-400/40 hover:text-amber-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 sm:px-2.5"
            >
              <Database className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Data Credits</span>
            </Link>

            {state && (
              <button
                type="button"
                onClick={leaveRoom}
                className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-slate-800/70 px-2 py-1.5 text-xs font-semibold text-slate-300 transition hover:border-rose-400/50 hover:text-rose-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 sm:px-2.5"
                title="Leave War Room back to Lobby"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Exit</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {state && (
        <HostControlDrawer
          state={state}
          open={showHostDrawer}
          onClose={() => setShowHostDrawer(false)}
        />
      )}
    </>
  );
}
