'use client';

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { audioController, type AudioSettings, type BroadcastCaption } from '@/audio/AudioController';
import { FRANCHISE_BY_ID } from '@/engine/constants';
import type { AuctionAction, AuctionState } from '@/engine/types';
import { LocalSimulationTransport } from '@/transport/LocalSimulationTransport';
import type {
  PublicRoomListing,
  RoomCreateParams,
  RoomTransport,
} from '@/transport/RoomTransport';
import type { FranchiseId } from '@/lib/schemas/player';

const DISPLAY_NAME_KEY = 'ipl_war_room_display_name';

interface AuctionContextValue {
  state: AuctionState | null;
  publicRooms: PublicRoomListing[];
  displayName: string;
  setDisplayName: (name: string) => void;
  audioSettings: AudioSettings;
  caption: BroadcastCaption | null;
  transportKind: RoomTransport['transportKind'];
  unlockAudio: () => void;
  dispatch: (action: AuctionAction) => void;
  createRoom: (params: Omit<RoomCreateParams, 'displayName'>) => AuctionState;
  joinRoomByCode: (code: string) => AuctionState;
  joinPublicRoom: (roomId: string) => AuctionState;
  simulatePeerJoin: (teamId: FranchiseId, peerName: string) => void;
  leaveRoom: () => void;
}

const AuctionContext = createContext<AuctionContextValue | null>(null);

export function AuctionProvider({ children }: { children: React.ReactNode }) {
  const transportRef = useRef<RoomTransport | null>(null);
  if (!transportRef.current) {
    transportRef.current = new LocalSimulationTransport();
  }

  const [state, setState] = useState<AuctionState | null>(null);
  const [publicRooms, setPublicRooms] = useState<PublicRoomListing[]>(() =>
    transportRef.current ? transportRef.current.getPublicRooms() : [],
  );
  const [displayName, setDisplayNameState] = useState<string>('Captain Maverick');
  const [audioSettings, setAudioSettings] = useState<AudioSettings>(() =>
    audioController.getSettings(),
  );
  const [caption, setCaption] = useState<BroadcastCaption | null>(null);

  // Hydrate Display Name from localStorage
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(DISPLAY_NAME_KEY);
      if (saved && saved.trim()) {
        setDisplayNameState(saved.trim());
      }
    } catch {
      // Ignore storage access errors
    }
  }, []);

  const setDisplayName = useCallback((name: string) => {
    const clean = name.slice(0, 24);
    setDisplayNameState(clean);
    try {
      window.localStorage.setItem(DISPLAY_NAME_KEY, clean);
    } catch {
      // Ignore storage access errors
    }
  }, []);

  useEffect(() => {
    const transport = transportRef.current;
    if (!transport) return;

    const unsubState = transport.subscribe((next) => setState(next));
    const unsubRooms = transport.subscribePublicRooms((rooms) => setPublicRooms(rooms));
    const unsubAudio = audioController.subscribeSettings((s) => setAudioSettings(s));
    const unsubCap = audioController.subscribeCaption((c) => setCaption(c));

    return () => {
      unsubState();
      unsubRooms();
      unsubAudio();
      unsubCap();
      transport.destroy();
      transportRef.current = null;
    };
  }, []);

  // Drive Broadcast Audio & Heartbeat cues from authoritative AuctionState changes
  const prevLotRef = useRef<number>(0);
  const prevBidCountRef = useRef<number>(0);
  const prevPhaseRef = useRef<string>('LOBBY');
  const prevWarnedLotRef = useRef<number>(0);
  const prevHeartbeatSecRef = useRef<number>(-1);

  useEffect(() => {
    if (!state) return;

    // 1. New player entry announcement
    if (
      state.lotNumber > prevLotRef.current &&
      state.currentPlayerId &&
      state.phase === 'PLAYER_ENTRY'
    ) {
      prevLotRef.current = state.lotNumber;
      prevBidCountRef.current = 0;
      prevWarnedLotRef.current = 0;
      prevHeartbeatSecRef.current = -1;
      const p = state.playersById[state.currentPlayerId];
      if (p) {
        audioController.announceEntry(state.currentSet, p.name, p.basePriceLakhs);
      }
    }

    // 2. Bid announcement + paddle click
    if (state.bidHistory.length > prevBidCountRef.current) {
      prevBidCountRef.current = state.bidHistory.length;
      const lastBid = state.bidHistory[state.bidHistory.length - 1];
      if (lastBid) {
        audioController.announceBid(lastBid.amountLakhs, lastBid.teamId);
      }
      prevWarnedLotRef.current = 0;
      prevHeartbeatSecRef.current = -1;
    }

    // 3. Going Once warning at 3s
    if (state.phase === 'GOING_ONCE' && prevWarnedLotRef.current !== state.lotNumber) {
      prevWarnedLotRef.current = state.lotNumber;
      audioController.announceGoingOnce();
    }

    // 4. Hammer result SFX & voice
    if (
      state.phase === 'HAMMER' &&
      prevPhaseRef.current !== 'HAMMER' &&
      state.lastHammerResult
    ) {
      const res = state.lastHammerResult;
      const p = state.playersById[res.playerId];
      if (res.status === 'SOLD' && res.teamId) {
        const teamName = FRANCHISE_BY_ID[res.teamId].name;
        audioController.announceSold(teamName, res.priceLakhs);
      } else if (p) {
        audioController.announceUnsold(p.name);
      }
    }

    prevPhaseRef.current = state.phase;
  }, [state]);

  // Heartbeat pulses at 3s, 2s, 1s
  useEffect(() => {
    if (!state || state.isPaused) return;
    if (state.phase !== 'GOING_ONCE' && state.phase !== 'GOING_TWICE') return;

    const timer = setInterval(() => {
      const remMs = state.phaseDeadlineMs - Date.now();
      const sec = Math.ceil(remMs / 1000);
      if (sec >= 1 && sec <= 3 && sec !== prevHeartbeatSecRef.current) {
        prevHeartbeatSecRef.current = sec;
        audioController.playHeartbeat(sec);
      }
    }, 90);

    return () => clearInterval(timer);
  }, [state]);

  const unlockAudio = useCallback(() => {
    audioController.unlock();
  }, []);

  const dispatch = useCallback((action: AuctionAction) => {
    audioController.unlock();
    transportRef.current?.dispatch(action);
  }, []);

  const createRoom = useCallback(
    (params: Omit<RoomCreateParams, 'displayName'>) => {
      audioController.unlock();
      if (!transportRef.current) {
        transportRef.current = new LocalSimulationTransport();
      }
      return transportRef.current.createRoom({
        ...params,
        displayName: displayName.trim() || 'War Room GM',
      });
    },
    [displayName],
  );

  const joinRoomByCode = useCallback(
    (code: string) => {
      audioController.unlock();
      if (!transportRef.current) {
        transportRef.current = new LocalSimulationTransport();
      }
      return transportRef.current.joinRoomByCode(
        code,
        displayName.trim() || 'War Room GM',
      );
    },
    [displayName],
  );

  const joinPublicRoom = useCallback(
    (roomId: string) => {
      audioController.unlock();
      if (!transportRef.current) {
        transportRef.current = new LocalSimulationTransport();
      }
      return transportRef.current.joinPublicRoom(
        roomId,
        displayName.trim() || 'War Room GM',
      );
    },
    [displayName],
  );

  const simulatePeerJoin = useCallback((teamId: FranchiseId, peerName: string) => {
    transportRef.current?.simulatePeerJoin(teamId, peerName);
  }, []);

  const leaveRoom = useCallback(() => {
    audioController.cancelSpeech();
    setState(null);
  }, []);

  return (
    <AuctionContext.Provider
      value={{
        state,
        publicRooms,
        displayName,
        setDisplayName,
        audioSettings,
        caption,
        transportKind: transportRef.current.transportKind,
        unlockAudio,
        dispatch,
        createRoom,
        joinRoomByCode,
        joinPublicRoom,
        simulatePeerJoin,
        leaveRoom,
      }}
    >
      {children}
    </AuctionContext.Provider>
  );
}

export function useAuction() {
  const ctx = useContext(AuctionContext);
  if (!ctx) throw new Error('useAuction must be used inside AuctionProvider');
  return ctx;
}
