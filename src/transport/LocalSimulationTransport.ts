import { decideBotRtm, pickNextBotBid } from '@/engine/bots';
import { FRANCHISE_CONFIGS, QUICK_REACTIONS } from '@/engine/constants';
import { createInitialAuctionState } from '@/engine/initializer';
import { auctionReducer } from '@/engine/reducer';
import type { AuctionAction, AuctionState } from '@/engine/types';
import { getAllPlayers } from '@/lib/playerRepo';
import type { FranchiseId } from '@/lib/schemas/player';
import type {
  PublicRoomListing,
  PublicRoomsListener,
  RoomCreateParams,
  RoomTransport,
  StateListener,
} from './RoomTransport';

const SIMULATED_PEER_NAMES = [
  'Aarav_BLR',
  'Vikram_CHE',
  'Neha_MUM',
  'Rohan_DEL',
  'Ananya_KOL',
  'Kabir_HYD',
  'Ishaan_JAI',
  'Meera_AHM',
];

function generateRoomCode(): string {
  const digits = Math.floor(1000 + Math.random() * 9000);
  return `IPL-${digits}`;
}

export class LocalSimulationTransport implements RoomTransport {
  public readonly transportKind = 'local-simulation' as const;

  private state: AuctionState | null = null;
  private stateListeners = new Set<StateListener>();
  private publicRoomsListeners = new Set<PublicRoomsListener>();
  private publicRooms: PublicRoomListing[] = [];

  private tickTimer: ReturnType<typeof setInterval> | null = null;
  private botTimer: ReturnType<typeof setTimeout> | null = null;
  private rtmTimer: ReturnType<typeof setTimeout> | null = null;
  private lobbyCountdownTimer: ReturnType<typeof setInterval> | null = null;
  private activePublicRoomId: string | null = null;

  constructor() {
    this.publicRooms = [
      {
        id: 'pub-mumbai-warroom',
        code: 'IPL-4418',
        title: 'IPL 2027 Mini-Auction · Express Arena',
        mode: 'IPL_2027',
        rtmEnabled: false,
        joinedHumans: 7,
        maxTeams: 10,
        startsInSec: 18,
        claimedTeams: {
          LSG: 'Aarav_BLR',
          KKR: 'Ananya_KOL',
          SRH: 'Kabir_HYD',
          DC: 'Rohan_DEL',
          MI: 'Neha_MUM',
          RR: 'Ishaan_JAI',
          RCB: 'Vikram_CHE',
        },
      },
      {
        id: 'pub-allstars-mega',
        code: 'IPL-7721',
        title: 'All-Stars Mega Auction · ₹130 Cr Reset',
        mode: 'ALL_STARS',
        rtmEnabled: true,
        joinedHumans: 4,
        maxTeams: 10,
        startsInSec: 27,
        claimedTeams: {
          CSK: 'Vikram_CHE',
          MI: 'Neha_MUM',
          RCB: 'Aarav_BLR',
          KKR: 'Ananya_KOL',
        },
      },
      {
        id: 'pub-late-night-mini',
        code: 'IPL-9105',
        title: 'IPL 2027 Mini-Auction · Strategy Room',
        mode: 'IPL_2027',
        rtmEnabled: true,
        joinedHumans: 3,
        maxTeams: 10,
        startsInSec: null,
        claimedTeams: {
          CSK: 'Meera_AHM',
          PBKS: 'Rohan_DEL',
          GT: 'Kabir_HYD',
        },
      },
    ];

    this.lobbyCountdownTimer = setInterval(() => {
      this.tickPublicRooms();
    }, 1000);
  }

  private tickPublicRooms(): void {
    let changed = false;
    this.publicRooms = this.publicRooms.map((room) => {
      // Simulate 4th player joining the 3/10 room occasionally
      if (room.joinedHumans === 3 && room.startsInSec === null && Math.random() < 0.08) {
        const unclaimed = FRANCHISE_CONFIGS.find((f) => !room.claimedTeams[f.id]);
        if (unclaimed) {
          changed = true;
          return {
            ...room,
            joinedHumans: 4,
            startsInSec: 30,
            claimedTeams: { ...room.claimedTeams, [unclaimed.id]: 'Siddharth_GG' },
          };
        }
      }

      if (room.joinedHumans >= 4 && room.startsInSec !== null) {
        changed = true;
        if (room.startsInSec <= 1) {
          if (
            this.activePublicRoomId === room.id &&
            this.state &&
            this.state.phase === 'LOBBY'
          ) {
            this.dispatch({ type: 'START_AUCTION', nowMs: Date.now() });
          }
          return {
            ...room,
            startsInSec: 30, // Reset preview counter for directory browsers
          };
        }
        return {
          ...room,
          startsInSec: room.startsInSec - 1,
        };
      }
      return room;
    });

    if (changed) {
      this.emitPublicRooms();
    }
  }

  private emitState(): void {
    if (!this.state) return;
    for (const listener of this.stateListeners) {
      listener(this.state);
    }
  }

  private emitPublicRooms(): void {
    const snapshot = [...this.publicRooms];
    for (const listener of this.publicRoomsListeners) {
      listener(snapshot);
    }
  }

  public getState(): AuctionState | null {
    return this.state;
  }

  public subscribe(listener: StateListener): () => void {
    this.stateListeners.add(listener);
    if (this.state) listener(this.state);
    return () => {
      this.stateListeners.delete(listener);
    };
  }

  public getPublicRooms(): PublicRoomListing[] {
    return [...this.publicRooms];
  }

  public subscribePublicRooms(listener: PublicRoomsListener): () => void {
    this.publicRoomsListeners.add(listener);
    listener([...this.publicRooms]);
    return () => {
      this.publicRoomsListeners.delete(listener);
    };
  }

  public createRoom(params: RoomCreateParams): AuctionState {
    this.stopSchedulers();
    this.activePublicRoomId = null;

    const code = params.roomCode ?? generateRoomCode();
    const players = getAllPlayers();
    const initial = createInitialAuctionState({
      players,
      mode: params.presetMode,
      roomMode: params.roomMode,
      roomCode: code,
      humanTeamId: params.preferredTeam ?? 'CSK',
      humanName: params.displayName,
      rtmEnabled: params.rtmEnabled ?? (params.presetMode === 'ALL_STARS'),
      seed: `${code}-${Date.now()}`,
    });

    this.state = initial;
    if (params.roomMode === 'SOLO') {
      this.state = auctionReducer(this.state, {
        type: 'START_AUCTION',
        nowMs: Date.now(),
      });
    }

    this.startClockLoop();
    this.scheduleNextAiAction();
    this.emitState();
    return this.state;
  }

  public joinRoomByCode(code: string, displayName: string): AuctionState {
    const matchingPublic = this.publicRooms.find(
      (r) => r.code.toUpperCase() === code.trim().toUpperCase(),
    );
    if (matchingPublic) {
      return this.joinPublicRoom(matchingPublic.id, displayName);
    }

    return this.createRoom({
      roomMode: 'PRIVATE',
      presetMode: 'IPL_2027',
      displayName,
      preferredTeam: 'CSK',
      roomCode: code.trim().toUpperCase() || generateRoomCode(),
    });
  }

  public joinPublicRoom(roomId: string, displayName: string): AuctionState {
    this.stopSchedulers();
    const room =
      this.publicRooms.find((r) => r.id === roomId) ??
      [...this.publicRooms].sort((a, b) => b.joinedHumans - a.joinedHumans)[0]!;

    this.activePublicRoomId = room.id;

    // Pick first unclaimed franchise for the local human
    const unclaimed =
      FRANCHISE_CONFIGS.find((f) => !room.claimedTeams[f.id])?.id ?? 'CSK';

    const players = getAllPlayers();
    let initial = createInitialAuctionState({
      players,
      mode: room.mode,
      roomMode: 'PUBLIC',
      roomCode: room.code,
      humanTeamId: unclaimed,
      humanName: displayName,
      rtmEnabled: room.rtmEnabled,
      seed: `${room.code}-${Date.now()}`,
    });

    // Label peer franchises with online human names (while AI executes their turns in local sim)
    const updatedFranchises = { ...initial.franchises };
    for (const [fid, peerName] of Object.entries(room.claimedTeams)) {
      const teamId = fid as FranchiseId;
      if (teamId === unclaimed || !peerName) continue;
      updatedFranchises[teamId] = {
        ...updatedFranchises[teamId],
        controllerName: `${peerName} (Live)`,
      };
    }

    initial = {
      ...initial,
      franchises: updatedFranchises,
    };

    // Update public room listing count (+1 human; start 30s auto-start if >= 4 humans)
    this.publicRooms = this.publicRooms.map((r) => {
      if (r.id !== room.id) return r;
      const nextCount = Math.min(r.maxTeams, r.joinedHumans + 1);
      return {
        ...r,
        joinedHumans: nextCount,
        startsInSec: nextCount >= 4 ? (r.startsInSec ?? 30) : null,
        claimedTeams: {
          ...r.claimedTeams,
          [unclaimed]: displayName,
        },
      };
    });
    this.emitPublicRooms();

    this.state = initial;
    this.startClockLoop();
    this.emitState();
    return this.state;
  }

  public simulatePeerJoin(teamId: FranchiseId, peerName: string): void {
    if (!this.state) return;
    const target = this.state.franchises[teamId];
    if (!target || target.id === this.state.localTeamId) return;

    this.state = {
      ...this.state,
      franchises: {
        ...this.state.franchises,
        [teamId]: {
          ...target,
          controllerName: peerName || SIMULATED_PEER_NAMES[0]!,
        },
      },
    };
    this.emitState();
  }

  public dispatch(action: AuctionAction): void {
    if (!this.state) return;

    const prevPhase = this.state.phase;
    const prevLot = this.state.lotNumber;
    const prevBidCount = this.state.bidHistory.length;

    const nextState = auctionReducer(this.state, action);
    if (nextState === this.state) return;
    this.state = nextState;

    const phaseChanged = prevPhase !== nextState.phase;
    const lotChanged = prevLot !== nextState.lotNumber;
    const bidChanged = nextState.bidHistory.length !== prevBidCount;

    if (
      phaseChanged ||
      lotChanged ||
      bidChanged ||
      action.type === 'RESUME' ||
      action.type === 'PAUSE' ||
      action.type === 'CONFIGURE_TEAM' ||
      action.type === 'SET_SPEED'
    ) {
      this.clearBotTimers();
      this.scheduleNextAiAction();
    }

    // Occasionally trigger an organic simulated peer reaction on huge bids
    if (nextState.bidHistory.length > prevBidCount && nextState.currentBidLakhs >= 800 && Math.random() < 0.35) {
      const bots = Object.values(nextState.franchises).filter(
        (f) => f.id !== nextState.currentBidderId && f.id !== nextState.localTeamId,
      );
      const sender = bots[Math.floor(Math.random() * bots.length)];
      const reactDef = QUICK_REACTIONS[Math.floor(Math.random() * 3)] ?? QUICK_REACTIONS[0];
      if (sender) {
        this.state = auctionReducer(this.state, {
          type: 'SEND_REACTION',
          reactionId: reactDef.id,
          senderName: sender.controllerName,
          teamId: sender.id,
          nowMs: Date.now(),
        });
      }
    }

    this.emitState();
  }

  private startClockLoop(): void {
    if (this.tickTimer) clearInterval(this.tickTimer);
    this.tickTimer = setInterval(() => {
      if (!this.state || this.state.isPaused) return;
      if (this.state.phase === 'LOBBY' || this.state.phase === 'COMPLETED') return;
      this.dispatch({ type: 'TICK', nowMs: Date.now() });
    }, 100);
  }

  private clearBotTimers(): void {
    if (this.botTimer) {
      clearTimeout(this.botTimer);
      this.botTimer = null;
    }
    if (this.rtmTimer) {
      clearTimeout(this.rtmTimer);
      this.rtmTimer = null;
    }
  }

  private scheduleNextAiAction(): void {
    if (!this.state || this.state.isPaused) return;

    if (this.state.phase === 'RTM_PENDING' && this.state.rtmCandidateTeamId) {
      const candId = this.state.rtmCandidateTeamId;
      const candTeam = this.state.franchises[candId];
      if (candTeam && (candTeam.controllerType === 'bot' || candTeam.copilotActive)) {
        this.rtmTimer = setTimeout(() => {
          if (!this.state || this.state.phase !== 'RTM_PENDING') return;
          const accept = decideBotRtm(this.state, candId);
          this.dispatch({
            type: 'USE_RTM',
            teamId: candId,
            accept,
            nowMs: Date.now(),
          });
        }, 1400);
      }
      return;
    }

    if (
      this.state.phase === 'PLAYER_ENTRY' ||
      this.state.phase === 'BIDDING' ||
      this.state.phase === 'GOING_ONCE' ||
      this.state.phase === 'GOING_TWICE'
    ) {
      const decision = pickNextBotBid(this.state);
      if (!decision) return;

      // Wait at least 950ms during initial PLAYER_ENTRY reveal before opening bot bid
      const minRevealDelay =
        this.state.phase === 'PLAYER_ENTRY' && this.state.bidHistory.length === 0 ? 1050 : 300;
      const delayMs = Math.max(minRevealDelay, decision.delayMs);

      this.botTimer = setTimeout(() => {
        if (!this.state || this.state.isPaused) return;
        this.dispatch({
          type: 'BID',
          teamId: decision.teamId,
          bidLakhs: decision.bidLakhs,
          nowMs: Date.now(),
          isBot: true,
          isCopilot: decision.isCopilot,
        });
      }, delayMs);
    }
  }

  private stopSchedulers(): void {
    if (this.tickTimer) {
      clearInterval(this.tickTimer);
      this.tickTimer = null;
    }
    this.clearBotTimers();
  }

  public destroy(): void {
    this.stopSchedulers();
    if (this.lobbyCountdownTimer) {
      clearInterval(this.lobbyCountdownTimer);
      this.lobbyCountdownTimer = null;
    }
    this.stateListeners.clear();
    this.publicRoomsListeners.clear();
  }
}
