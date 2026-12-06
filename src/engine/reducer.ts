import type { FranchiseId, Player } from '@/lib/schemas/player';
import {
  BID_RESET_TIMER_MS,
  GOING_ONCE_THRESHOLD_MS,
  GOING_TWICE_THRESHOLD_MS,
  HAMMER_HOLD_MS,
  INITIAL_TIMER_MS,
  MAX_OVERSEAS_PLAYERS,
  MAX_SQUAD_SIZE,
  MIN_BASE_PRICE_LAKHS,
  PLAYER_ENTRY_DISPLAY_MS,
  QUICK_REACTIONS,
  RTM_DECISION_MS,
} from './constants';
import { nextRandom } from './rng';
import { createInitialAuctionState } from './initializer';
import type {
  AuctionAction,
  AuctionState,
  BidEvent,
  FranchiseState,
  HammerResult,
} from './types';
import {
  canUseRtm,
  computeMaxAllowedBidLakhs,
  validateBid,
} from './validation';

function getTimingDurations(speedMultiplier: 1 | 2 | 3) {
  if (speedMultiplier === 3) {
    return {
      initialMs: 3_500,
      bidResetMs: 2_500,
      entryDisplayMs: 500,
      goingOnceMs: 1_500,
      goingTwiceMs: 800,
      hammerHoldMs: 900,
      rtmMs: 3_000,
    };
  }
  if (speedMultiplier === 2) {
    return {
      initialMs: 6_000,
      bidResetMs: 4_000,
      entryDisplayMs: 900,
      goingOnceMs: 2_000,
      goingTwiceMs: 1_000,
      hammerHoldMs: 1_400,
      rtmMs: 4_000,
    };
  }
  return {
    initialMs: INITIAL_TIMER_MS,
    bidResetMs: BID_RESET_TIMER_MS,
    entryDisplayMs: PLAYER_ENTRY_DISPLAY_MS,
    goingOnceMs: GOING_ONCE_THRESHOLD_MS,
    goingTwiceMs: GOING_TWICE_THRESHOLD_MS,
    hammerHoldMs: HAMMER_HOLD_MS,
    rtmMs: RTM_DECISION_MS,
  };
}

function resolvePreviousFranchiseId(
  state: AuctionState,
  player: Player,
): FranchiseId | null {
  const prev = player.previousTeam;
  if (!prev) return null;
  if (prev in state.franchises) {
    return prev as FranchiseId;
  }
  return null;
}

function canAnyFranchiseContinue(state: AuctionState): boolean {
  const teams = Object.values(state.franchises);
  const minQueueBase = state.queue.reduce((min, id) => {
    const p = state.playersById[id];
    return p ? Math.min(min, p.basePriceLakhs) : min;
  }, Infinity);

  const threshold = Number.isFinite(minQueueBase) ? minQueueBase : MIN_BASE_PRICE_LAKHS;
  return teams.some(
    (team) =>
      team.roster.length < MAX_SQUAD_SIZE &&
      computeMaxAllowedBidLakhs(team) >= threshold,
  );
}

function hasAnyOpenSlotAndBudget(state: AuctionState): boolean {
  return Object.values(state.franchises).some(
    (team) =>
      team.roster.length < MAX_SQUAD_SIZE &&
      computeMaxAllowedBidLakhs(team) >= MIN_BASE_PRICE_LAKHS,
  );
}

function buildAcceleratedQueue(
  state: AuctionState,
  explicitNominatedIds?: string[],
): string[] {
  const picks: string[] = [];
  const pickedSet = new Set<string>();

  if (explicitNominatedIds && explicitNominatedIds.length > 0) {
    for (const pid of explicitNominatedIds) {
      if (state.unsoldIds.includes(pid) && !pickedSet.has(pid)) {
        pickedSet.add(pid);
        picks.push(pid);
      }
    }
  }

  // Each franchise with open slots nominates up to 2 unsold players they can afford
  const teams = Object.values(state.franchises);
  for (const team of teams) {
    if (team.roster.length >= MAX_SQUAD_SIZE) continue;
    const maxAllowed = computeMaxAllowedBidLakhs(team);
    if (maxAllowed < MIN_BASE_PRICE_LAKHS) continue;

    const affordable = state.unsoldIds
      .filter((pid) => !pickedSet.has(pid))
      .map((pid) => state.playersById[pid])
      .filter((p): p is Player => {
        if (!p) return false;
        if (p.basePriceLakhs > maxAllowed) return false;
        if (p.isOverseas && team.overseasCount >= MAX_OVERSEAS_PLAYERS) return false;
        return true;
      })
      .sort((a, b) => b.rating - a.rating);

    for (const candidate of affordable.slice(0, 2)) {
      pickedSet.add(candidate.id);
      picks.push(candidate.id);
    }
  }

  return picks;
}

function awardPlayerToTeam(
  state: AuctionState,
  teamId: FranchiseId,
  priceLakhs: number,
  rtmUsed: boolean,
  nowMs: number,
): AuctionState {
  const playerId = state.currentPlayerId;
  if (!playerId) return state;
  const player = state.playersById[playerId];
  const team = state.franchises[teamId];
  if (!player || !team) return state;

  const updatedTeam: FranchiseState = {
    ...team,
    purseLakhs: team.purseLakhs - priceLakhs,
    roster: [
      ...team.roster,
      {
        playerId,
        acquiredPriceLakhs: priceLakhs,
        isRetained: false,
        rtmUsed,
        boughtAtSet: state.acceleratedRoundStarted ? 8 : player.set,
      },
    ],
    overseasCount: team.overseasCount + (player.isOverseas ? 1 : 0),
    roleCounts: {
      ...team.roleCounts,
      [player.role]: team.roleCounts[player.role] + 1,
    },
  };

  const result: HammerResult = {
    playerId,
    status: 'SOLD',
    teamId,
    priceLakhs,
    rtmUsed,
    timestampMs: nowMs,
  };

  const timings = getTimingDurations(state.settings.speedMultiplier);

  return {
    ...state,
    phase: 'HAMMER',
    franchises: {
      ...state.franchises,
      [teamId]: updatedTeam,
    },
    soldLedger: [
      ...state.soldLedger,
      {
        playerId,
        teamId,
        priceLakhs,
        basePriceLakhs: player.basePriceLakhs,
        rtmUsed,
        set: state.acceleratedRoundStarted ? 8 : player.set,
        timestampMs: nowMs,
      },
    ],
    lastHammerResult: result,
    rtmCandidateTeamId: null,
    rtmOriginalBidderId: null,
    hammerDeadlineMs: nowMs + timings.hammerHoldMs,
  };
}

function applyMissedTurnTracking(state: AuctionState): AuctionState {
  if (state.roomMode !== 'PUBLIC') return state;
  const interacted = new Set(state.interactedInCurrentLot);
  const updatedFranchises = { ...state.franchises };

  for (const teamId of Object.keys(updatedFranchises) as FranchiseId[]) {
    const team = updatedFranchises[teamId];
    if (team.controllerType !== 'human') continue;
    if (team.roster.length >= MAX_SQUAD_SIZE) continue;

    if (interacted.has(teamId)) {
      updatedFranchises[teamId] = {
        ...team,
        consecutiveMissedTurns: 0,
      };
    } else {
      const nextMissed = team.consecutiveMissedTurns + 1;
      updatedFranchises[teamId] = {
        ...team,
        consecutiveMissedTurns: nextMissed,
        copilotActive: nextMissed >= 2 ? true : team.copilotActive,
      };
    }
  }

  return {
    ...state,
    franchises: updatedFranchises,
  };
}

function resolveHammer(state: AuctionState, nowMs: number): AuctionState {
  if (!state.currentPlayerId) return state;
  const player = state.playersById[state.currentPlayerId];
  if (!player) return state;

  const trackedState = applyMissedTurnTracking(state);
  const timings = getTimingDurations(trackedState.settings.speedMultiplier);

  if (trackedState.currentBidderId !== null) {
    // Check RTM eligibility before final hammer if enabled
    const prevTeamId = resolvePreviousFranchiseId(trackedState, player);
    if (
      prevTeamId &&
      canUseRtm(trackedState, prevTeamId, player, trackedState.currentBidLakhs)
    ) {
      return {
        ...trackedState,
        phase: 'RTM_PENDING',
        rtmCandidateTeamId: prevTeamId,
        rtmOriginalBidderId: trackedState.currentBidderId,
        rtmDeadlineMs: nowMs + timings.rtmMs,
      };
    }

    return awardPlayerToTeam(
      trackedState,
      trackedState.currentBidderId,
      trackedState.currentBidLakhs,
      false,
      nowMs,
    );
  }

  // UNSOLD
  const result: HammerResult = {
    playerId: player.id,
    status: 'UNSOLD',
    teamId: null,
    priceLakhs: 0,
    rtmUsed: false,
    timestampMs: nowMs,
  };

  return {
    ...trackedState,
    phase: 'HAMMER',
    unsoldIds: trackedState.unsoldIds.includes(player.id)
      ? trackedState.unsoldIds
      : [...trackedState.unsoldIds, player.id],
    lastHammerResult: result,
    hammerDeadlineMs: nowMs + timings.hammerHoldMs,
  };
}

function nominateNextPlayer(
  state: AuctionState,
  nowMs: number,
  explicitPlayerId?: string,
): AuctionState {
  const timings = getTimingDurations(state.settings.speedMultiplier);

  if (!hasAnyOpenSlotAndBudget(state)) {
    return {
      ...state,
      phase: 'COMPLETED',
      currentPlayerId: null,
      currentBidLakhs: 0,
      currentBidderId: null,
    };
  }

  let nextQueue = [...state.queue];
  let nextId: string | undefined;

  if (explicitPlayerId && state.playersById[explicitPlayerId]) {
    nextId = explicitPlayerId;
    nextQueue = nextQueue.filter((id) => id !== explicitPlayerId);
  } else {
    while (nextQueue.length > 0 && !nextId) {
      const candidateId = nextQueue.shift();
      if (!candidateId) break;
      const p = state.playersById[candidateId];
      if (!p) continue;
      // Only skip if literally NO team with open slots can even afford basePriceLakhs (or overseas slot)
      const anyEligibleTeam = Object.values(state.franchises).some((team) => {
        if (team.roster.length >= MAX_SQUAD_SIZE) return false;
        if (p.isOverseas && team.overseasCount >= MAX_OVERSEAS_PLAYERS) return false;
        return computeMaxAllowedBidLakhs(team) >= p.basePriceLakhs;
      });
      if (anyEligibleTeam) {
        nextId = candidateId;
      } else {
        // Put directly into unsold if no franchise can legally open bidding on them
        state = {
          ...state,
          unsoldIds: state.unsoldIds.includes(p.id)
            ? state.unsoldIds
            : [...state.unsoldIds, p.id],
        };
      }
    }
  }

  if (!nextId) {
    // Queue exhausted; check Accelerated Round Set 8
    if (!state.acceleratedRoundStarted && state.unsoldIds.length > 0 && hasAnyOpenSlotAndBudget(state)) {
      const accQueue = buildAcceleratedQueue(state);
      if (accQueue.length > 0) {
        const firstAcc = accQueue.shift()!;
        const p = state.playersById[firstAcc]!;
        const [, nextSeed] = nextRandom(state.rngSeed);
        return {
          ...state,
          rngSeed: nextSeed,
          acceleratedRoundStarted: true,
          queue: accQueue,
          currentSet: 8,
          phase: 'PLAYER_ENTRY',
          currentPlayerId: firstAcc,
          currentBidLakhs: p.basePriceLakhs,
          currentBidderId: null,
          bidHistory: [],
          phaseStartedAtMs: nowMs,
          phaseDeadlineMs: nowMs + timings.initialMs,
          interactedInCurrentLot: [],
          lotNumber: state.lotNumber + 1,
        };
      }
    }

    return {
      ...state,
      queue: [],
      phase: 'COMPLETED',
      currentPlayerId: null,
      currentBidLakhs: 0,
      currentBidderId: null,
    };
  }

  const nextPlayer = state.playersById[nextId]!;
  const [, nextSeed] = nextRandom(state.rngSeed);

  return {
    ...state,
    rngSeed: nextSeed,
    queue: nextQueue,
    currentSet: state.acceleratedRoundStarted ? 8 : nextPlayer.set,
    phase: 'PLAYER_ENTRY',
    currentPlayerId: nextPlayer.id,
    currentBidLakhs: nextPlayer.basePriceLakhs,
    currentBidderId: null,
    bidHistory: [],
    phaseStartedAtMs: nowMs,
    phaseDeadlineMs: nowMs + timings.initialMs,
    interactedInCurrentLot: [],
    lotNumber: state.lotNumber + 1,
  };
}

/**
 * Pure, deterministic auction reducer: `(state, action) => state`.
 */
export function auctionReducer(state: AuctionState, action: AuctionAction): AuctionState {
  switch (action.type) {
    case 'START_AUCTION': {
      if (state.phase !== 'LOBBY') return state;
      return nominateNextPlayer(state, action.nowMs);
    }

    case 'NOMINATE': {
      return nominateNextPlayer(state, action.nowMs, action.playerId);
    }

    case 'BID': {
      const validation = validateBid(state, action.teamId, action.bidLakhs);
      if (!validation.valid) {
        return state;
      }

      const timings = getTimingDurations(state.settings.speedMultiplier);
      const nextAmount = validation.requiredBidLakhs;
      const bidEvent: BidEvent = {
        id: `bid-${state.lotNumber}-${state.bidHistory.length + 1}-${action.teamId}`,
        teamId: action.teamId,
        amountLakhs: nextAmount,
        timestampMs: action.nowMs,
        isBot: Boolean(action.isBot),
        isCopilot: Boolean(action.isCopilot),
      };

      const prevTeam = state.franchises[action.teamId];
      const isHumanManualBid = !action.isBot && !action.isCopilot;
      const updatedTeam: FranchiseState = isHumanManualBid
        ? {
            ...prevTeam,
            consecutiveMissedTurns: 0,
            copilotActive: false,
          }
        : prevTeam;

      const interacted = state.interactedInCurrentLot.includes(action.teamId)
        ? state.interactedInCurrentLot
        : [...state.interactedInCurrentLot, action.teamId];

      return {
        ...state,
        phase: 'BIDDING',
        franchises: {
          ...state.franchises,
          [action.teamId]: updatedTeam,
        },
        currentBidLakhs: nextAmount,
        currentBidderId: action.teamId,
        bidHistory: [...state.bidHistory, bidEvent],
        phaseDeadlineMs: action.nowMs + timings.bidResetMs,
        interactedInCurrentLot: interacted,
      };
    }

    case 'TICK': {
      if (state.isPaused) return state;
      if (state.phase === 'LOBBY' || state.phase === 'COMPLETED') return state;

      const timings = getTimingDurations(state.settings.speedMultiplier);

      if (state.phase === 'HAMMER') {
        if (action.nowMs >= state.hammerDeadlineMs) {
          if (!canAnyFranchiseContinue(state) && state.queue.length === 0) {
            return {
              ...state,
              phase: 'COMPLETED',
              currentPlayerId: null,
            };
          }
          return nominateNextPlayer({ ...state, phase: 'NEXT' }, action.nowMs);
        }
        return state;
      }

      if (state.phase === 'RTM_PENDING') {
        if (action.nowMs >= state.rtmDeadlineMs && state.rtmOriginalBidderId) {
          return awardPlayerToTeam(
            state,
            state.rtmOriginalBidderId,
            state.currentBidLakhs,
            false,
            action.nowMs,
          );
        }
        return state;
      }

      if (state.phase === 'NEXT') {
        return nominateNextPlayer(state, action.nowMs);
      }

      const remainingMs = state.phaseDeadlineMs - action.nowMs;
      if (remainingMs <= 0) {
        return resolveHammer(state, action.nowMs);
      }

      if (remainingMs <= timings.goingTwiceMs) {
        return state.phase === 'GOING_TWICE' ? state : { ...state, phase: 'GOING_TWICE' };
      }

      if (remainingMs <= timings.goingOnceMs) {
        return state.phase === 'GOING_ONCE' ? state : { ...state, phase: 'GOING_ONCE' };
      }

      if (
        state.phase === 'PLAYER_ENTRY' &&
        action.nowMs - state.phaseStartedAtMs >= timings.entryDisplayMs
      ) {
        return { ...state, phase: 'BIDDING' };
      }

      return state;
    }

    case 'HAMMER': {
      if (
        state.phase === 'PLAYER_ENTRY' ||
        state.phase === 'BIDDING' ||
        state.phase === 'GOING_ONCE' ||
        state.phase === 'GOING_TWICE'
      ) {
        return resolveHammer(state, action.nowMs);
      }
      return state;
    }

    case 'ADVANCE_NEXT': {
      if (state.phase === 'HAMMER' || state.phase === 'NEXT') {
        return nominateNextPlayer({ ...state, phase: 'NEXT' }, action.nowMs);
      }
      return state;
    }

    case 'USE_RTM': {
      if (state.phase !== 'RTM_PENDING' || state.rtmCandidateTeamId !== action.teamId) {
        return state;
      }
      const player = state.currentPlayerId ? state.playersById[state.currentPlayerId] : undefined;
      if (!player) return state;

      if (action.accept && canUseRtm(state, action.teamId, player, state.currentBidLakhs)) {
        return awardPlayerToTeam(state, action.teamId, state.currentBidLakhs, true, action.nowMs);
      }
      if (state.rtmOriginalBidderId) {
        return awardPlayerToTeam(
          state,
          state.rtmOriginalBidderId,
          state.currentBidLakhs,
          false,
          action.nowMs,
        );
      }
      return state;
    }

    case 'PAUSE': {
      if (state.isPaused || state.phase === 'LOBBY' || state.phase === 'COMPLETED') {
        return state;
      }
      const targetDeadline =
        state.phase === 'HAMMER'
          ? state.hammerDeadlineMs
          : state.phase === 'RTM_PENDING'
            ? state.rtmDeadlineMs
            : state.phaseDeadlineMs;
      return {
        ...state,
        isPaused: true,
        pausedFromPhase: state.phase,
        pausedRemainingMs: Math.max(0, targetDeadline - action.nowMs),
      };
    }

    case 'RESUME': {
      if (!state.isPaused) return state;
      const rem = state.pausedRemainingMs ?? 3_000;
      const resumedPhase = state.pausedFromPhase ?? state.phase;
      return {
        ...state,
        isPaused: false,
        pausedFromPhase: null,
        pausedRemainingMs: null,
        phaseDeadlineMs:
          resumedPhase !== 'HAMMER' && resumedPhase !== 'RTM_PENDING'
            ? action.nowMs + rem
            : state.phaseDeadlineMs,
        hammerDeadlineMs:
          resumedPhase === 'HAMMER' ? action.nowMs + rem : state.hammerDeadlineMs,
        rtmDeadlineMs:
          resumedPhase === 'RTM_PENDING' ? action.nowMs + rem : state.rtmDeadlineMs,
      };
    }

    case 'TOGGLE_RTM': {
      return {
        ...state,
        settings: {
          ...state.settings,
          rtmEnabled: action.enabled,
        },
      };
    }

    case 'SET_SPEED': {
      return {
        ...state,
        settings: {
          ...state.settings,
          speedMultiplier: action.speedMultiplier,
        },
      };
    }

    case 'SET_PRESET': {
      if (state.phase !== 'LOBBY') return state;
      const rebuilt = createInitialAuctionState({
        players: Object.values(state.playersById),
        mode: action.mode,
        roomMode: state.roomMode,
        roomCode: state.roomCode,
        humanTeamId: state.localTeamId,
        rtmEnabled: state.settings.rtmEnabled,
        seed: state.rngSeed,
      });
      const preservedFranchises = { ...rebuilt.franchises };
      for (const fid of Object.keys(preservedFranchises) as FranchiseId[]) {
        const prevTeam = state.franchises[fid];
        const freshTeam = preservedFranchises[fid];
        preservedFranchises[fid] = {
          ...freshTeam,
          controllerType: prevTeam.controllerType,
          controllerName: prevTeam.controllerName,
          personality: prevTeam.personality,
        };
      }
      return {
        ...rebuilt,
        hostTeamId: state.hostTeamId,
        localTeamId: state.localTeamId,
        settings: {
          ...rebuilt.settings,
          speedMultiplier: state.settings.speedMultiplier,
        },
        franchises: preservedFranchises,
      };
    }

    case 'CONFIGURE_TEAM': {
      const target = state.franchises[action.teamId];
      if (!target) return state;
      return {
        ...state,
        franchises: {
          ...state.franchises,
          [action.teamId]: {
            ...target,
            controllerType: action.controllerType ?? target.controllerType,
            controllerName: action.controllerName ?? target.controllerName,
            personality: action.personality ?? target.personality,
            copilotActive: action.copilotActive ?? target.copilotActive,
          },
        },
      };
    }

    case 'SKIP_PLAYER': {
      if (
        state.phase !== 'PLAYER_ENTRY' &&
        state.phase !== 'BIDDING' &&
        state.phase !== 'GOING_ONCE' &&
        state.phase !== 'GOING_TWICE' &&
        state.phase !== 'RTM_PENDING'
      ) {
        return state;
      }
      const skippedId = state.currentPlayerId;
      const nextUnsold =
        skippedId && !state.unsoldIds.includes(skippedId)
          ? [...state.unsoldIds, skippedId]
          : state.unsoldIds;
      return nominateNextPlayer(
        {
          ...state,
          unsoldIds: nextUnsold,
          rtmCandidateTeamId: null,
          rtmOriginalBidderId: null,
        },
        action.nowMs,
      );
    }

    case 'UNDO_LAST_BID': {
      if (
        state.bidHistory.length === 0 ||
        (state.phase !== 'BIDDING' &&
          state.phase !== 'GOING_ONCE' &&
          state.phase !== 'GOING_TWICE' &&
          state.phase !== 'PLAYER_ENTRY')
      ) {
        return state;
      }
      const player = state.currentPlayerId ? state.playersById[state.currentPlayerId] : null;
      if (!player) return state;

      const trimmed = state.bidHistory.slice(0, -1);
      const prevBid = trimmed[trimmed.length - 1] ?? null;
      const timings = getTimingDurations(state.settings.speedMultiplier);

      return {
        ...state,
        phase: 'BIDDING',
        bidHistory: trimmed,
        currentBidLakhs: prevBid ? prevBid.amountLakhs : player.basePriceLakhs,
        currentBidderId: prevBid ? prevBid.teamId : null,
        phaseDeadlineMs: action.nowMs + timings.bidResetMs,
      };
    }

    case 'JUMP_TO_SET': {
      if (state.phase === 'COMPLETED') return state;
      const targetSet = Math.max(1, Math.min(7, action.setNumber));
      const skippedIds: string[] = [];
      if (state.currentPlayerId) skippedIds.push(state.currentPlayerId);

      const remainingQueue: string[] = [];
      for (const pid of state.queue) {
        const p = state.playersById[pid];
        if (p && p.set < targetSet) {
          skippedIds.push(pid);
        } else {
          remainingQueue.push(pid);
        }
      }
      const mergedUnsold = Array.from(new Set([...state.unsoldIds, ...skippedIds]));
      return nominateNextPlayer(
        {
          ...state,
          queue: remainingQueue,
          unsoldIds: mergedUnsold,
          rtmCandidateTeamId: null,
          rtmOriginalBidderId: null,
        },
        action.nowMs,
      );
    }

    case 'TRIGGER_ACCELERATED_ROUND': {
      if (state.phase === 'COMPLETED') return state;
      const extraUnsold = [...state.unsoldIds, ...state.queue];
      const tempState: AuctionState = {
        ...state,
        unsoldIds: Array.from(new Set(extraUnsold)),
        queue: [],
        acceleratedRoundStarted: false,
      };
      const accQueue = buildAcceleratedQueue(tempState, action.nominatedIds);
      if (accQueue.length === 0) {
        return {
          ...tempState,
          phase: 'COMPLETED',
          currentPlayerId: null,
          currentBidLakhs: 0,
          currentBidderId: null,
        };
      }
      return nominateNextPlayer(
        {
          ...tempState,
          acceleratedRoundStarted: true,
          queue: accQueue,
          currentSet: 8,
        },
        action.nowMs,
      );
    }

    case 'END_AUCTION': {
      return {
        ...state,
        phase: 'COMPLETED',
        isPaused: false,
        currentPlayerId: null,
        currentBidLakhs: 0,
        currentBidderId: null,
      };
    }

    case 'SEND_REACTION': {
      const def = QUICK_REACTIONS.find((q) => q.id === action.reactionId);
      if (!def) return state;
      const nextReactions = [
        ...state.reactions.slice(-15),
        {
          id: `react-${action.nowMs}-${state.reactions.length}`,
          reactionId: def.id,
          emoji: def.emoji,
          label: def.label,
          senderName: action.senderName,
          teamId: action.teamId,
          timestampMs: action.nowMs,
        },
      ];
      return {
        ...state,
        reactions: nextReactions,
      };
    }

    case 'VOTE_BEST_SQUAD': {
      return {
        ...state,
        votes: {
          ...state.votes,
          [action.voterId]: action.teamId,
        },
      };
    }

    case 'CLAIM_FRANCHISE': {
      const target = state.franchises[action.teamId];
      if (!target) return state;
      const wasHost = state.localTeamId === state.hostTeamId;
      return {
        ...state,
        hostTeamId: wasHost ? action.teamId : state.hostTeamId,
        localTeamId: action.teamId,
        franchises: {
          ...state.franchises,
          [action.teamId]: {
            ...target,
            controllerType: 'human',
            controllerName: action.playerName,
            isConnected: true,
            copilotActive: false,
            consecutiveMissedTurns: 0,
          },
        },
      };
    }

    case 'RELEASE_FRANCHISE': {
      const target = state.franchises[action.teamId];
      if (!target) return state;
      return {
        ...state,
        localTeamId: state.localTeamId === action.teamId ? null : state.localTeamId,
        franchises: {
          ...state.franchises,
          [action.teamId]: {
            ...target,
            controllerType: 'bot',
            controllerName: `${target.shortName} AI`,
            copilotActive: false,
            consecutiveMissedTurns: 0,
          },
        },
      };
    }

    case 'SET_COPILOT': {
      const target = state.franchises[action.teamId];
      if (!target) return state;
      return {
        ...state,
        franchises: {
          ...state.franchises,
          [action.teamId]: {
            ...target,
            copilotActive: action.active,
            consecutiveMissedTurns: action.active ? target.consecutiveMissedTurns : 0,
          },
        },
      };
    }

    case 'SET_CONNECTION': {
      const target = state.franchises[action.teamId];
      if (!target) return state;
      return {
        ...state,
        franchises: {
          ...state.franchises,
          [action.teamId]: {
            ...target,
            isConnected: action.connected,
            copilotActive: !action.connected ? true : false,
            consecutiveMissedTurns: action.connected ? 0 : target.consecutiveMissedTurns,
          },
        },
      };
    }

    default:
      return state;
  }
}
