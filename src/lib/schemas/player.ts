import { z } from 'zod';

export const ALLOWED_BASE_PRICE_SLABS_LAKHS = [
  200, 150, 125, 100, 75, 50, 40, 30,
] as const;

export const PlayerRoleSchema = z.enum([
  'Opener',
  'Middle Order',
  'Finisher',
  'WK',
  'Pace',
  'Spin',
  'All-Rounder',
]);
export type PlayerRole = z.infer<typeof PlayerRoleSchema>;

export const RawRoleSchema = z.enum([
  'Batter',
  'Bowler',
  'All-Rounder',
  'Wicketkeeper',
]);
export type RawRole = z.infer<typeof RawRoleSchema>;

export const FranchiseIdSchema = z.enum([
  'CSK',
  'DC',
  'GT',
  'KKR',
  'LSG',
  'MI',
  'PBKS',
  'RCB',
  'RR',
  'SRH',
]);
export type FranchiseId = z.infer<typeof FranchiseIdSchema>;

export const PhaseStatSchema = z.object({
  runs: z.number().int().min(0),
  balls: z.number().int().min(0),
  strikeRate: z.number().min(0),
  wickets: z.number().int().min(0),
  ballsBowled: z.number().int().min(0),
  runsConceded: z.number().int().min(0),
  economy: z.number().min(0),
});
export type PhaseStat = z.infer<typeof PhaseStatSchema>;

export const PlayerStatsSchema = z.object({
  matches: z.number().int().min(0),
  innings: z.number().int().min(0),
  runs: z.number().int().min(0),
  ballsFaced: z.number().int().min(0),
  strikeRate: z.number().min(0),
  battingAverage: z.number().min(0),
  highestScore: z.number().int().min(0),
  fifties: z.number().int().min(0),
  hundreds: z.number().int().min(0),
  fours: z.number().int().min(0),
  sixes: z.number().int().min(0),
  wickets: z.number().int().min(0),
  ballsBowled: z.number().int().min(0),
  runsConceded: z.number().int().min(0),
  economy: z.number().min(0),
  bowlingAverage: z.number().min(0),
  bestBowling: z.string().nullable(),
  phaseSplits: z.object({
    powerplay: PhaseStatSchema,
    middle: PhaseStatSchema,
    death: PhaseStatSchema,
  }),
});
export type PlayerStats = z.infer<typeof PlayerStatsSchema>;

export const AuctionHistoryEntrySchema = z.object({
  year: z.number().int().min(2008).max(2030),
  team: z.string().min(1),
  priceLakhs: z.number().int().min(0),
  status: z.enum(['sold', 'retained', 'unsold']),
  source: z.string().min(1),
});
export type AuctionHistoryEntry = z.infer<typeof AuctionHistoryEntrySchema>;

export const DataSourceTagSchema = z.enum([
  'cricsheet',
  'iplt20-2027',
  'iplt20-2025-2026',
  'kaggle-bhuvanesh',
  'kaggle-rixabhh',
  'github-abhi227070',
  'wikidata',
  'derived',
  'verified-sample',
]);
export type DataSourceTag = z.infer<typeof DataSourceTagSchema>;

export const PlayerProvenanceSchema = z.object({
  name: DataSourceTagSchema,
  nationality: DataSourceTagSchema,
  dob: DataSourceTagSchema.optional(),
  battingStyle: DataSourceTagSchema.optional(),
  bowlingStyle: DataSourceTagSchema.optional(),
  role: DataSourceTagSchema,
  basePriceLakhs: DataSourceTagSchema,
  battingStats: DataSourceTagSchema,
  bowlingStats: DataSourceTagSchema,
  phaseSplits: DataSourceTagSchema,
  auctionHistory: DataSourceTagSchema,
  retainedTeam: DataSourceTagSchema.optional(),
  photoUrl: DataSourceTagSchema.optional(),
});
export type PlayerProvenance = z.infer<typeof PlayerProvenanceSchema>;

export const PlayerSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  shortName: z.string().min(1),
  initials: z.string().min(1).max(3),
  photoUrl: z.string().nullable(),
  nationality: z.string().min(1),
  countryCode: z.string().min(2).max(4),
  isOverseas: z.boolean(),
  capped: z.boolean(),
  age: z.number().int().min(14).max(70).nullable(),
  dob: z.string().nullable(),
  battingStyle: z.string().nullable(),
  bowlingStyle: z.string().nullable(),
  role: PlayerRoleSchema,
  rawRole: RawRoleSchema,
  poolStatus: z.enum(['auction_2027', 'retained_2027', 'all_stars']),
  retainedTeam: FranchiseIdSchema.nullable(),
  retainedPriceLakhs: z.number().int().min(0).nullable(),
  previousTeam: z.string().nullable(),
  set: z.number().int().min(1).max(8),
  officialSetNo: z.number().int().min(1).max(60).nullable(),
  serialNo: z.number().int().min(1).nullable(),
  basePriceLakhs: z.number().int().refine(
    (val) => (ALLOWED_BASE_PRICE_SLABS_LAKHS as readonly number[]).includes(val),
    { message: 'basePriceLakhs must match an allowed IPL slab' },
  ),
  aiValuationLakhs: z.number().int().min(30),
  rating: z.number().int().min(35).max(100),
  stats: PlayerStatsSchema,
  auctionHistory: z.array(AuctionHistoryEntrySchema),
  fitTags: z.array(z.string()),
  externalIds: z.object({
    cricsheetId: z.string().optional(),
    cricinfoId: z.string().optional(),
    cricvizId: z.string().optional(),
    wikidataQid: z.string().optional(),
  }),
  provenance: PlayerProvenanceSchema,
});
export type Player = z.infer<typeof PlayerSchema>;

export const PlayerDatabaseSchema = z.object({
  meta: z.object({
    generatedAt: z.string(),
    version: z.string(),
    sources: z.array(z.string()),
    counts: z.object({
      total: z.number().int(),
      auction2027Pool: z.number().int(),
      retained2027: z.number().int(),
      allStarsMarquee: z.number().int(),
      overseas: z.number().int(),
      indian: z.number().int(),
    }),
  }),
  players: z.array(PlayerSchema).min(65),
});
export type PlayerDatabase = z.infer<typeof PlayerDatabaseSchema>;
