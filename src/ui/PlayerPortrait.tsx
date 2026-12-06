'use client';

import React, { useEffect, useState } from 'react';
import type { Player, PlayerRole } from '@/lib/schemas/player';

const ROLE_AVATAR_GRADIENT: Record<PlayerRole, string> = {
  Opener: 'from-amber-300 via-orange-500 to-rose-600',
  'Middle Order': 'from-sky-400 via-blue-600 to-indigo-700',
  Finisher: 'from-rose-400 via-pink-600 to-purple-700',
  WK: 'from-emerald-400 via-teal-600 to-cyan-700',
  Pace: 'from-red-500 via-orange-600 to-amber-500',
  Spin: 'from-violet-400 via-purple-600 to-fuchsia-700',
  'All-Rounder': 'from-amber-300 via-emerald-500 to-cyan-600',
};

const COUNTRY_FLAG_EMOJI: Record<string, string> = {
  IN: '🇮🇳',
  AU: '🇦🇺',
  GB: '🇬🇧',
  NZ: '🇳🇿',
  ZA: '🇿🇦',
  WI: '🏝️',
  LK: '🇱🇰',
  AF: '🇦🇫',
  BD: '🇧🇩',
  IE: '🇮🇪',
  ZW: '🇿🇼',
  NL: '🇳🇱',
  US: '🇺🇸',
  NA: '🇳🇦',
  NP: '🇳🇵',
  AE: '🇦🇪',
};

export function PlayerPortrait({
  player,
  size = 'lg',
  showCountryBadge = true,
}: {
  player: Player;
  size?: 'sm' | 'md' | 'lg';
  showCountryBadge?: boolean;
}) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [player.id, player.photoUrl]);

  const avatarGradient = ROLE_AVATAR_GRADIENT[player.role];
  const flag = COUNTRY_FLAG_EMOJI[player.countryCode] ?? '🏏';
  const showPhoto = Boolean(player.photoUrl) && !imgFailed;

  const sizeClass =
    size === 'sm'
      ? 'h-14 w-14 text-lg'
      : size === 'md'
        ? 'h-16 w-16 text-2xl'
        : 'h-24 w-24 text-3xl sm:h-28 sm:w-28 sm:text-4xl';

  return (
    <div className="relative flex-shrink-0 self-start sm:self-center">
      <div
        className={`relative overflow-hidden rounded-2xl bg-gradient-to-br ${avatarGradient} p-0.5 shadow-2xl ring-2 ring-white/25 ${sizeClass}`}
      >
        <div className="relative flex h-full w-full items-center justify-center overflow-hidden rounded-[14px] bg-slate-950/60">
          {showPhoto && player.photoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={player.photoUrl}
              alt={player.name}
              loading="eager"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="h-full w-full object-cover object-top"
            />
          ) : (
            <div className="relative flex h-full w-full items-center justify-center">
              {/* Stylized silhouette bust behind initials for uncapped/offline fallback */}
              <svg
                viewBox="0 0 64 64"
                className="absolute inset-0 h-full w-full opacity-25"
                aria-hidden="true"
              >
                <circle cx="32" cy="23" r="11" fill="white" />
                <path d="M14 58 C14 42, 50 42, 50 58 Z" fill="white" />
              </svg>
              <span className="relative z-10 font-display font-black tracking-wider text-white drop-shadow">
                {player.initials}
              </span>
            </div>
          )}

          {/* Subtle bottom vignette inside portrait frame */}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-6 bg-gradient-to-t from-slate-950/75 to-transparent" />
        </div>
      </div>

      {showCountryBadge && (
        <span
          className="absolute -bottom-2 -right-2 inline-flex items-center gap-1 rounded-full border border-white/25 bg-slate-950 px-2 py-0.5 font-mono text-[11px] font-bold text-white shadow-lg"
          title={player.nationality}
        >
          <span>{flag}</span>
          <span>{player.countryCode}</span>
        </span>
      )}
    </div>
  );
}
