import React from 'react';
import { getStaticPlayerDatabase } from '@/lib/playerRepo';
import { WarRoomClient } from '@/ui/WarRoomClient';

export default function HomePage() {
  const db = getStaticPlayerDatabase();

  // Select top marquee auction + retained icons for the Lobby Spotlight showcase
  const spotlightAuction = db.players
    .filter((p) => p.poolStatus === 'auction_2027' && p.set === 1)
    .sort((a, b) => b.rating - a.rating)
    .slice(0, 4);
  const spotlightStars = db.players
    .filter((p) => p.poolStatus === 'retained_2027')
    .sort((a, b) => b.rating - a.rating)
    .slice(0, 4);

  const featuredPlayers = [...spotlightAuction, ...spotlightStars];

  return (
    <WarRoomClient
      totalPoolCount={db.meta.counts.auction2027Pool}
      retainedCount={db.meta.counts.retained2027}
      featuredPlayers={featuredPlayers}
    />
  );
}
