'use client';

import React from 'react';
import type { Player } from '@/lib/schemas/player';
import { useAuction } from '@/store/AuctionContext';
import { AuctionStage } from '@/ui/AuctionStage';
import { LobbyScreen } from '@/ui/LobbyScreen';
import { PostAuctionReport } from '@/ui/PostAuctionReport';
import { RoomLobbyWait } from '@/ui/RoomLobbyWait';
import { TopNav } from '@/ui/TopNav';

export function WarRoomClient({
  totalPoolCount,
  retainedCount,
  featuredPlayers,
}: {
  totalPoolCount: number;
  retainedCount: number;
  featuredPlayers: Player[];
}) {
  const { state } = useAuction();

  return (
    <div className="stadium-grid min-h-screen">
      <TopNav />
      {!state && (
        <LobbyScreen
          totalPoolCount={totalPoolCount}
          retainedCount={retainedCount}
          featuredPlayers={featuredPlayers}
        />
      )}
      {state && state.phase === 'LOBBY' && <RoomLobbyWait state={state} />}
      {state && state.phase !== 'LOBBY' && state.phase !== 'COMPLETED' && (
        <AuctionStage state={state} />
      )}
      {state && state.phase === 'COMPLETED' && <PostAuctionReport state={state} />}
    </div>
  );
}
