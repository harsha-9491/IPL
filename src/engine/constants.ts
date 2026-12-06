import type { FranchiseId } from '@/lib/schemas/player';

export const AUCTION_CAP_LAKHS = 13000; // ₹130 Cr
export const MAX_SQUAD_SIZE = 25;
export const MIN_SQUAD_SIZE = 18;
export const MAX_OVERSEAS_PLAYERS = 8;
export const MIN_BASE_PRICE_LAKHS = 30;

export const INITIAL_TIMER_MS = 12_000;
export const BID_RESET_TIMER_MS = 7_000;
export const PLAYER_ENTRY_DISPLAY_MS = 1_500;
export const GOING_ONCE_THRESHOLD_MS = 3_000;
export const GOING_TWICE_THRESHOLD_MS = 1_500;
export const HAMMER_HOLD_MS = 2_400;
export const RTM_DECISION_MS = 6_000;

export const SET_LABELS: Record<number, { code: string; name: string; description: string }> = {
  1: { code: 'M1', name: 'Marquee Stars', description: 'Premier capped international & Indian icons' },
  2: { code: 'BA1', name: 'Capped Batters', description: 'Specialist top & middle-order batters' },
  3: { code: 'AR1', name: 'Capped All-Rounders', description: 'Multi-skill batting & bowling match-winners' },
  4: { code: 'WK1', name: 'Capped Wicketkeepers', description: 'Glovework & explosive keeper-batters' },
  5: { code: 'FA1', name: 'Capped Fast Bowlers', description: 'Express pace & death-over specialists' },
  6: { code: 'SP1', name: 'Capped Spinners', description: 'Wrist spinners, mystery spin & finger spinners' },
  7: { code: 'UNC', name: 'Uncapped Talent', description: 'Domestic breakout stars & associate picks' },
  8: { code: 'ACC', name: 'Accelerated Round', description: '2 unsold nominations per franchise' },
};

export interface FranchiseMeta {
  id: FranchiseId;
  name: string;
  shortName: string;
  city: string;
  primaryColor: string;
  secondaryColor: string;
  glowColor: string;
  badgeBg: string;
  /** Remaining purse in Lakhs for Mode A (IPL 2027 Mini-Auction) */
  modeAPurseLakhs: number;
  /** Official vacant total slots in Mode A (for reference & verification) */
  modeAOpenSlots: number;
  /** Official vacant overseas slots in Mode A */
  modeAOpenOverseas: number;
}

// Remaining purses in ₹ Lakhs for IPL 2027 Mini-Auction (sum = 29,795 Lakhs = ₹297.95 Cr)
// verify against iplt20.com
export const FRANCHISE_CONFIGS: readonly FranchiseMeta[] = [
  {
    id: 'LSG',
    name: 'Lucknow Super Giants',
    shortName: 'LSG',
    city: 'Lucknow',
    primaryColor: '#00AEEF',
    secondaryColor: '#F26522',
    glowColor: 'rgba(0, 174, 239, 0.45)',
    badgeBg: 'from-sky-500 to-indigo-700',
    modeAPurseLakhs: 4745, // ₹47.45 Cr // verify against iplt20.com
    modeAOpenSlots: 7,
    modeAOpenOverseas: 3,
  },
  {
    id: 'KKR',
    name: 'Kolkata Knight Riders',
    shortName: 'KKR',
    city: 'Kolkata',
    primaryColor: '#7C3AED',
    secondaryColor: '#F59E0B',
    glowColor: 'rgba(124, 58, 237, 0.45)',
    badgeBg: 'from-purple-700 to-amber-500',
    modeAPurseLakhs: 4165, // ₹41.65 Cr // verify against iplt20.com
    modeAOpenSlots: 8,
    modeAOpenOverseas: 3,
  },
  {
    id: 'SRH',
    name: 'Sunrisers Hyderabad',
    shortName: 'SRH',
    city: 'Hyderabad',
    primaryColor: '#F97316',
    secondaryColor: '#1E293B',
    glowColor: 'rgba(249, 115, 22, 0.45)',
    badgeBg: 'from-orange-500 to-red-700',
    modeAPurseLakhs: 4015, // ₹40.15 Cr // verify against iplt20.com
    modeAOpenSlots: 7,
    modeAOpenOverseas: 3,
  },
  {
    id: 'DC',
    name: 'Delhi Capitals',
    shortName: 'DC',
    city: 'New Delhi',
    primaryColor: '#2563EB',
    secondaryColor: '#EF4444',
    glowColor: 'rgba(37, 99, 235, 0.45)',
    badgeBg: 'from-blue-600 to-red-600',
    modeAPurseLakhs: 3950, // ₹39.50 Cr // verify against iplt20.com
    modeAOpenSlots: 9,
    modeAOpenOverseas: 4,
  },
  {
    id: 'MI',
    name: 'Mumbai Indians',
    shortName: 'MI',
    city: 'Mumbai',
    primaryColor: '#0EA5E9',
    secondaryColor: '#FACC15',
    glowColor: 'rgba(14, 165, 233, 0.45)',
    badgeBg: 'from-blue-600 to-amber-400',
    modeAPurseLakhs: 3260, // ₹32.60 Cr // verify against iplt20.com
    modeAOpenSlots: 9,
    modeAOpenOverseas: 2,
  },
  {
    id: 'CSK',
    name: 'Chennai Super Kings',
    shortName: 'CSK',
    city: 'Chennai',
    primaryColor: '#FACC15',
    secondaryColor: '#1D4ED8',
    glowColor: 'rgba(250, 204, 21, 0.45)',
    badgeBg: 'from-yellow-400 to-amber-600',
    modeAPurseLakhs: 2805, // ₹28.05 Cr // verify against iplt20.com
    modeAOpenSlots: 6,
    modeAOpenOverseas: 2,
  },
  {
    id: 'RR',
    name: 'Rajasthan Royals',
    shortName: 'RR',
    city: 'Jaipur',
    primaryColor: '#EC4899',
    secondaryColor: '#1E40AF',
    glowColor: 'rgba(236, 72, 153, 0.45)',
    badgeBg: 'from-pink-500 to-indigo-700',
    modeAPurseLakhs: 2705, // ₹27.05 Cr // verify against iplt20.com
    modeAOpenSlots: 6,
    modeAOpenOverseas: 3,
  },
  {
    id: 'PBKS',
    name: 'Punjab Kings',
    shortName: 'PBKS',
    city: 'Mullanpur',
    primaryColor: '#EF4444',
    secondaryColor: '#CBD5E1',
    glowColor: 'rgba(239, 68, 68, 0.45)',
    badgeBg: 'from-red-600 to-rose-800',
    modeAPurseLakhs: 1860, // ₹18.60 Cr // verify against iplt20.com
    modeAOpenSlots: 6,
    modeAOpenOverseas: 2,
  },
  {
    id: 'RCB',
    name: 'Royal Challengers Bengaluru',
    shortName: 'RCB',
    city: 'Bengaluru',
    primaryColor: '#DC2626',
    secondaryColor: '#F59E0B',
    glowColor: 'rgba(220, 38, 38, 0.45)',
    badgeBg: 'from-red-700 to-slate-900',
    modeAPurseLakhs: 1415, // ₹14.15 Cr // verify against iplt20.com
    modeAOpenSlots: 5,
    modeAOpenOverseas: 1,
  },
  {
    id: 'GT',
    name: 'Gujarat Titans',
    shortName: 'GT',
    city: 'Ahmedabad',
    primaryColor: '#14B8A6',
    secondaryColor: '#F59E0B',
    glowColor: 'rgba(20, 184, 166, 0.45)',
    badgeBg: 'from-slate-800 to-teal-600',
    modeAPurseLakhs: 875, // ₹8.75 Cr // verify against iplt20.com
    modeAOpenSlots: 3,
    modeAOpenOverseas: 2,
  },
] as const;

export const FRANCHISE_BY_ID: Record<FranchiseId, FranchiseMeta> = FRANCHISE_CONFIGS.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<FranchiseId, FranchiseMeta>,
);

export const QUICK_REACTIONS = [
  { id: 'bidding_war', emoji: '🔥', label: 'Bidding War!' },
  { id: 'robbery', emoji: '💰', label: 'Highway Robbery' },
  { id: 'overpaid', emoji: '😱', label: 'Overpaid!' },
  { id: 'watch_this', emoji: '🤫', label: 'Watch This' },
  { id: 'smart_buy', emoji: '👏', label: 'Smart Buy' },
  { id: 'rip_purse', emoji: '💀', label: 'RIP Purse' },
] as const;

export type QuickReactionId = (typeof QUICK_REACTIONS)[number]['id'];
