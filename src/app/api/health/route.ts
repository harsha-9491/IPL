import { NextResponse } from 'next/server';
import { getStaticPlayerDatabase } from '@/lib/playerRepo';

export async function GET() {
  const db = getStaticPlayerDatabase();

  return NextResponse.json(
    {
      ok: true,
      service: 'ipl-auction-war-room',
      playersCount: db.meta.counts.total,
      auction2027Pool: db.meta.counts.auction2027Pool,
      retained2027: db.meta.counts.retained2027,
    },
    { status: 200 },
  );
}
