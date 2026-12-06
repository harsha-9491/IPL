import fullDb from '@data/players.json';
import sampleDb from '@data/players.sample.json';
import { PlayerDatabaseSchema, type Player, type PlayerDatabase } from '@/lib/schemas/player';

let cachedDb: PlayerDatabase | null = null;

/**
 * Loads the validated static player database generated at build time.
 * Falls back cleanly to the 65-player verified sample DB if needed.
 * Never scrapes or performs runtime network requests.
 */
export function getStaticPlayerDatabase(): PlayerDatabase {
  if (cachedDb) return cachedDb;
  try {
    cachedDb = PlayerDatabaseSchema.parse(fullDb);
    return cachedDb;
  } catch {
    cachedDb = PlayerDatabaseSchema.parse(sampleDb);
    return cachedDb;
  }
}

export function getAllPlayers(): Player[] {
  return getStaticPlayerDatabase().players;
}
