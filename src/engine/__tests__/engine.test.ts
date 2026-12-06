import { describe, expect, it } from 'vitest';
import sampleDb from '../../../data/players.sample.json';
import fullDb from '../../../data/players.json';
import { PlayerDatabaseSchema, type FranchiseId } from '@/lib/schemas/player';
import {
  BID_RESET_TIMER_MS,
  FRANCHISE_CONFIGS,
  INITIAL_TIMER_MS,
  MAX_OVERSEAS_PLAYERS,
  MAX_SQUAD_SIZE,
  MIN_SQUAD_SIZE,
} from '../constants';
import { createInitialAuctionState } from '../initializer';
import { auctionReducer } from '../reducer';
import { decideBotRtm, pickNextBotBid } from '../bots';
import {
  computeMandatoryReserveLakhs,
  getBidIncrementLakhs,
  getNextBidAmount,
  validateBid,
} from '../validation';
import { concludeAuctionWinner, generateAllSquadReports } from '../grader';

describe('IPL 2027 Franchise & Player Database Integrity', () => {
  it('asserts Mode A remaining purses sum to ₹297.95 Cr (29,795 Lakhs) and open slots sum to 66 (25 OS)', () => {
    const purseSumLakhs = FRANCHISE_CONFIGS.reduce((sum, f) => sum + f.modeAPurseLakhs, 0);
    expect(purseSumLakhs).toBe(29795);
    expect(purseSumLakhs / 100).toBeCloseTo(297.95, 2);

    const openSlotsSum = FRANCHISE_CONFIGS.reduce((sum, f) => sum + f.modeAOpenSlots, 0);
    const openOsSum = FRANCHISE_CONFIGS.reduce((sum, f) => sum + f.modeAOpenOverseas, 0);
    expect(openSlotsSum).toBe(66);
    expect(openOsSum).toBe(25);
  });

  it('validates both players.sample.json (65) and players.json against Zod schema', () => {
    const parsedSample = PlayerDatabaseSchema.parse(sampleDb);
    expect(parsedSample.players).toHaveLength(65);

    const parsedFull = PlayerDatabaseSchema.parse(fullDb);
    const auction2027 = parsedFull.players.filter((p) => p.poolStatus === 'auction_2027');
    const retained2027 = parsedFull.players.filter((p) => p.poolStatus === 'retained_2027');
    expect(auction2027).toHaveLength(282);
    expect(retained2027).toHaveLength(184);
    expect(retained2027.filter((p) => p.isOverseas)).toHaveLength(55);
    expect(parsedFull.meta.counts.allStarsMarquee).toBeGreaterThanOrEqual(150);
  });
});

describe('Bid Increments & Validation Rules', () => {
  it('applies exact IPL bid increment slabs across all boundaries', () => {
    expect(getBidIncrementLakhs(30)).toBe(5);
    expect(getBidIncrementLakhs(95)).toBe(5);
    expect(getBidIncrementLakhs(100)).toBe(10);
    expect(getBidIncrementLakhs(190)).toBe(10);
    expect(getBidIncrementLakhs(200)).toBe(20);
    expect(getBidIncrementLakhs(480)).toBe(20);
    expect(getBidIncrementLakhs(500)).toBe(25);
    expect(getBidIncrementLakhs(1500)).toBe(25);

    expect(getNextBidAmount(75, false, 75)).toBe(75);
    expect(getNextBidAmount(75, true, 75)).toBe(80);
    expect(getNextBidAmount(100, true, 100)).toBe(110);
    expect(getNextBidAmount(200, true, 200)).toBe(220);
    expect(getNextBidAmount(500, true, 200)).toBe(525);
  });

  it('computes mandatory slot reserve accurately', () => {
    expect(computeMandatoryReserveLakhs(0)).toBe((MIN_SQUAD_SIZE - 1) * 30); // 17 * 30 = 510L
    expect(computeMandatoryReserveLakhs(16)).toBe(30); // 17th player leaves 1 mandatory slot
    expect(computeMandatoryReserveLakhs(17)).toBe(0); // 18th player fulfills minimum 18
    expect(computeMandatoryReserveLakhs(18)).toBe(0);
  });

  it('rejects already-leading, squad-full, overseas-full, paused, and purse-reserve violations', () => {
    const parsedSample = PlayerDatabaseSchema.parse(sampleDb);
    let state = createInitialAuctionState({
      players: parsedSample.players,
      mode: 'ALL_STARS',
      roomMode: 'SOLO',
      humanTeamId: 'CSK',
      seed: 42,
    });
    state = auctionReducer(state, { type: 'START_AUCTION', nowMs: 1_000 });

    const playerId = state.currentPlayerId!;
    const player = state.playersById[playerId]!;

    // 1. Valid opening bid
    state = auctionReducer(state, { type: 'BID', teamId: 'CSK', nowMs: 1_500 });
    expect(state.currentBidderId).toBe('CSK');
    expect(state.currentBidLakhs).toBe(player.basePriceLakhs);

    // 2. Reject already leading
    const selfBid = validateBid(state, 'CSK');
    expect(selfBid.valid).toBe(false);
    expect(selfBid.reasonCode).toBe('ALREADY_LEADING');

    // 3. Reject when paused
    const paused = auctionReducer(state, { type: 'PAUSE', nowMs: 2_000 });
    expect(validateBid(paused, 'MI').reasonCode).toBe('AUCTION_PAUSED');

    // 4. Reject when squad full (25/25)
    const fullSquadState = {
      ...state,
      franchises: {
        ...state.franchises,
        MI: {
          ...state.franchises.MI,
          roster: Array.from({ length: MAX_SQUAD_SIZE }, (_, idx) => ({
            playerId: `dummy-${idx}`,
            acquiredPriceLakhs: 30,
            isRetained: false,
            rtmUsed: false,
            boughtAtSet: 1,
          })),
        },
      },
    };
    expect(validateBid(fullSquadState, 'MI').reasonCode).toBe('SQUAD_FULL');

    // 5. Reject when overseas full (8/8) for overseas player
    const osPlayer = parsedSample.players.find((p) => p.isOverseas)!;
    const osLotState = {
      ...state,
      currentPlayerId: osPlayer.id,
      currentBidderId: null,
      currentBidLakhs: osPlayer.basePriceLakhs,
      franchises: {
        ...state.franchises,
        RCB: {
          ...state.franchises.RCB,
          overseasCount: MAX_OVERSEAS_PLAYERS,
        },
      },
    };
    expect(validateBid(osLotState, 'RCB').reasonCode).toBe('OVERSEAS_FULL');

    // 6. Reject when exceeding purse after mandatory reserve
    const lowPurseState = {
      ...state,
      franchises: {
        ...state.franchises,
        DC: {
          ...state.franchises.DC,
          purseLakhs: 530, // 0 players -> reserve 510L -> max bid 20L
        },
      },
    };
    const res = validateBid(lowPurseState, 'DC');
    expect(res.valid).toBe(false);
    expect(res.reasonCode).toBe('INSUFFICIENT_PURSE_RESERVE');
  });
});

describe('Deterministic State Machine, Timer, and RTM', () => {
  it('progresses cleanly through LOBBY -> PLAYER_ENTRY -> BIDDING -> GOING_ONCE -> GOING_TWICE -> HAMMER -> NEXT', () => {
    const parsedSample = PlayerDatabaseSchema.parse(sampleDb);
    let state = createInitialAuctionState({
      players: parsedSample.players,
      mode: 'ALL_STARS',
      roomMode: 'SOLO',
      seed: 101,
    });
    expect(state.phase).toBe('LOBBY');

    // Start at t=10_000 -> 12s deadline (t=22_000)
    state = auctionReducer(state, { type: 'START_AUCTION', nowMs: 10_000 });
    expect(state.phase).toBe('PLAYER_ENTRY');
    expect(state.phaseDeadlineMs).toBe(10_000 + INITIAL_TIMER_MS);

    // At t=12_000 -> BIDDING
    state = auctionReducer(state, { type: 'TICK', nowMs: 12_000 });
    expect(state.phase).toBe('BIDDING');

    // At t=19_200 (2.8s remaining) -> GOING_ONCE
    state = auctionReducer(state, { type: 'TICK', nowMs: 19_200 });
    expect(state.phase).toBe('GOING_ONCE');

    // At t=20_800 (1.2s remaining) -> GOING_TWICE
    state = auctionReducer(state, { type: 'TICK', nowMs: 20_800 });
    expect(state.phase).toBe('GOING_TWICE');

    // Valid bid at t=21_000 resets timer to 7s (t=28_000) and moves back to BIDDING
    state = auctionReducer(state, { type: 'BID', teamId: 'LSG', nowMs: 21_000 });
    expect(state.phase).toBe('BIDDING');
    expect(state.phaseDeadlineMs).toBe(21_000 + BID_RESET_TIMER_MS);
    expect(state.currentBidderId).toBe('LSG');

    // Pause at t=24_000 (4_000ms remaining) and resume at t=30_000 -> deadline 34_000
    state = auctionReducer(state, { type: 'PAUSE', nowMs: 24_000 });
    expect(state.isPaused).toBe(true);
    state = auctionReducer(state, { type: 'RESUME', nowMs: 30_000 });
    expect(state.isPaused).toBe(false);
    expect(state.phaseDeadlineMs).toBe(34_000);

    // Hammer at t=34_000 -> SOLD to LSG
    const boughtId = state.currentPlayerId!;
    const paidPrice = state.currentBidLakhs;
    state = auctionReducer(state, { type: 'TICK', nowMs: 34_000 });
    expect(state.phase).toBe('HAMMER');
    expect(state.lastHammerResult?.status).toBe('SOLD');
    expect(state.lastHammerResult?.teamId).toBe('LSG');
    expect(state.franchises.LSG.roster.some((r) => r.playerId === boughtId)).toBe(true);
    expect(state.franchises.LSG.purseLakhs).toBe(13000 - paidPrice);

    // Advance after hammer hold -> NEXT nominated
    state = auctionReducer(state, { type: 'TICK', nowMs: state.hammerDeadlineMs + 10 });
    expect(state.phase).toBe('PLAYER_ENTRY');
    expect(state.currentPlayerId).not.toBe(boughtId);
  });

  it('supports USE_RTM when enabled for a player with previousTeam', () => {
    const parsedSample = PlayerDatabaseSchema.parse(sampleDb);
    const rtmCandidate = parsedSample.players.find(
      (p) => p.poolStatus === 'auction_2027' && p.previousTeam && p.previousTeam !== 'LSG',
    )!;
    const prevTeam = rtmCandidate.previousTeam as FranchiseId;

    let state = createInitialAuctionState({
      players: parsedSample.players,
      mode: 'IPL_2027',
      roomMode: 'PRIVATE',
      rtmEnabled: true,
      seed: 7,
    });
    state = auctionReducer(state, { type: 'NOMINATE', playerId: rtmCandidate.id, nowMs: 1_000 });
    state = auctionReducer(state, { type: 'BID', teamId: 'LSG', nowMs: 1_500 });
    state = auctionReducer(state, { type: 'HAMMER', nowMs: 9_000 });

    expect(state.phase).toBe('RTM_PENDING');
    expect(state.rtmCandidateTeamId).toBe(prevTeam);

    state = auctionReducer(state, {
      type: 'USE_RTM',
      teamId: prevTeam,
      accept: true,
      nowMs: 10_000,
    });
    expect(state.phase).toBe('HAMMER');
    expect(state.lastHammerResult?.teamId).toBe(prevTeam);
    expect(state.lastHammerResult?.rtmUsed).toBe(true);
  });
});

describe('Full 10-Team AI Bot Simulation', () => {
  it('completes a full 10-team Mode A IPL 2027 auction without stalls or illegal bids', () => {
    const parsedFull = PlayerDatabaseSchema.parse(fullDb);
    let state = createInitialAuctionState({
      players: parsedFull.players,
      mode: 'IPL_2027',
      roomMode: 'SOLO',
      humanTeamId: null, // All 10 teams controlled by Smart AI bots
      seed: 'full-sim-2027',
    });

    // Verify starting retained rosters = 184
    const initialTotalRoster = Object.values(state.franchises).reduce(
      (sum, t) => sum + t.roster.length,
      0,
    );
    expect(initialTotalRoster).toBe(184);

    let nowMs = 1_000_000;
    state = auctionReducer(state, { type: 'START_AUCTION', nowMs });

    let guard = 0;
    while (state.phase !== 'COMPLETED' && guard < 25_000) {
      guard += 1;

      if (state.phase === 'RTM_PENDING' && state.rtmCandidateTeamId) {
        const accept = decideBotRtm(state, state.rtmCandidateTeamId);
        state = auctionReducer(state, {
          type: 'USE_RTM',
          teamId: state.rtmCandidateTeamId,
          accept,
          nowMs,
        });
        continue;
      }

      if (state.phase === 'HAMMER') {
        nowMs = state.hammerDeadlineMs + 10;
        state = auctionReducer(state, { type: 'TICK', nowMs });
        continue;
      }

      const decision = pickNextBotBid(state);
      if (decision && nowMs + decision.delayMs < state.phaseDeadlineMs) {
        const validation = validateBid(state, decision.teamId, decision.bidLakhs);
        expect(validation.valid).toBe(true);
        nowMs += decision.delayMs;
        state = auctionReducer(state, {
          type: 'BID',
          teamId: decision.teamId,
          bidLakhs: decision.bidLakhs,
          nowMs,
          isBot: true,
        });
      } else {
        nowMs = state.phaseDeadlineMs + 10;
        state = auctionReducer(state, { type: 'TICK', nowMs });
      }
    }

    expect(state.phase).toBe('COMPLETED');
    expect(guard).toBeLessThan(25_000);

    // Assert every single franchise obeys caps & non-negative purse
    for (const team of Object.values(state.franchises)) {
      expect(team.purseLakhs).toBeGreaterThanOrEqual(0);
      expect(team.roster.length).toBeLessThanOrEqual(MAX_SQUAD_SIZE);
      expect(team.overseasCount).toBeLessThanOrEqual(MAX_OVERSEAS_PLAYERS);
    }

    // Assert post-auction grading succeeds for all 10 teams
    const reports = generateAllSquadReports(state);
    expect(reports).toHaveLength(10);
  });

  it('completes a full 10-team Mode B All-Stars Mega Auction and triggers AI Co-Pilot after 2 missed turns', () => {
    const parsedSample = PlayerDatabaseSchema.parse(sampleDb);
    let state = createInitialAuctionState({
      players: parsedSample.players,
      mode: 'ALL_STARS',
      roomMode: 'PUBLIC',
      humanTeamId: 'MI',
      humanName: 'Tester',
      seed: 'mega-sim-2027',
    });

    // Verify all 10 teams start at ₹130 Cr (13000 L) with empty rosters
    for (const t of Object.values(state.franchises)) {
      expect(t.purseLakhs).toBe(13000);
      expect(t.roster).toHaveLength(0);
    }

    let nowMs = 2_000_000;
    state = auctionReducer(state, { type: 'START_AUCTION', nowMs });

    // Miss 2 consecutive lots for human team MI -> copilotActive becomes true
    state = auctionReducer(state, { type: 'HAMMER', nowMs: nowMs + 12_000 });
    expect(state.franchises.MI.consecutiveMissedTurns).toBe(1);
    expect(state.franchises.MI.copilotActive).toBe(false);

    nowMs = state.hammerDeadlineMs + 10;
    state = auctionReducer(state, { type: 'TICK', nowMs });
    state = auctionReducer(state, { type: 'HAMMER', nowMs: nowMs + 12_000 });
    expect(state.franchises.MI.consecutiveMissedTurns).toBe(2);
    expect(state.franchises.MI.copilotActive).toBe(true);

    // Complete rest of auction with AI + Co-Pilot
    let guard = 0;
    while (state.phase !== 'COMPLETED' && guard < 10_000) {
      guard += 1;
      if (state.phase === 'HAMMER') {
        nowMs = state.hammerDeadlineMs + 10;
        state = auctionReducer(state, { type: 'TICK', nowMs });
        continue;
      }
      const decision = pickNextBotBid(state);
      if (decision && nowMs + decision.delayMs < state.phaseDeadlineMs) {
        nowMs += decision.delayMs;
        state = auctionReducer(state, {
          type: 'BID',
          teamId: decision.teamId,
          bidLakhs: decision.bidLakhs,
          nowMs,
          isBot: true,
          isCopilot: decision.isCopilot,
        });
      } else {
        nowMs = state.phaseDeadlineMs + 10;
        state = auctionReducer(state, { type: 'TICK', nowMs });
      }
    }

    expect(state.phase).toBe('COMPLETED');
    expect(state.franchises.MI.roster.length).toBeGreaterThan(0);

    const reports = generateAllSquadReports(state);
    const verdict = concludeAuctionWinner(reports);
    expect(verdict).not.toBeNull();
    expect(verdict!.winner.aggregateStats.totalRuns).toBeGreaterThan(0);
    expect(verdict!.reasons).toHaveLength(4);
  });

  it('supports full host powers: SET_PRESET, CONFIGURE_TEAM, UNDO_LAST_BID, SKIP_PLAYER, and JUMP_TO_SET', () => {
    const parsedSample = PlayerDatabaseSchema.parse(sampleDb);
    let state = createInitialAuctionState({
      players: parsedSample.players,
      mode: 'IPL_2027',
      roomMode: 'PRIVATE',
      humanTeamId: 'CSK',
      seed: 99,
    });

    state = auctionReducer(state, { type: 'SET_PRESET', mode: 'ALL_STARS' });
    expect(state.mode).toBe('ALL_STARS');
    expect(state.franchises.CSK.purseLakhs).toBe(13000);

    state = auctionReducer(state, {
      type: 'CONFIGURE_TEAM',
      teamId: 'MI',
      personality: 'value_hunter',
      controllerType: 'human',
      controllerName: 'Guest_MI',
    });
    expect(state.franchises.MI.personality).toBe('value_hunter');
    expect(state.franchises.MI.controllerType).toBe('human');

    state = auctionReducer(state, { type: 'START_AUCTION', nowMs: 1_000 });
    const firstLotId = state.currentPlayerId!;
    const basePrice = state.playersById[firstLotId]!.basePriceLakhs;
    state = auctionReducer(state, { type: 'BID', teamId: 'CSK', nowMs: 1_500 });
    state = auctionReducer(state, { type: 'BID', teamId: 'LSG', nowMs: 2_000 });
    expect(state.currentBidderId).toBe('LSG');

    state = auctionReducer(state, { type: 'UNDO_LAST_BID', nowMs: 2_500 });
    expect(state.currentBidderId).toBe('CSK');
    expect(state.currentBidLakhs).toBe(basePrice);

    state = auctionReducer(state, { type: 'SKIP_PLAYER', nowMs: 3_000 });
    expect(state.unsoldIds).toContain(firstLotId);
    expect(state.currentPlayerId).not.toBe(firstLotId);

    state = auctionReducer(state, { type: 'JUMP_TO_SET', setNumber: 5, nowMs: 4_000 });
    expect(state.currentSet).toBeGreaterThanOrEqual(5);
  });
});
