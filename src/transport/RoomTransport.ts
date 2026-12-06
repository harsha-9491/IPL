import type { AuctionAction, AuctionPresetMode, AuctionState, LobbyRoomMode } from '@/engine/types';
import type { FranchiseId } from '@/lib/schemas/player';

export interface PublicRoomListing {
  id: string;
  code: string;
  title: string;
  mode: AuctionPresetMode;
  rtmEnabled: boolean;
  joinedHumans: number;
  maxTeams: number;
  startsInSec: number | null;
  claimedTeams: Partial<Record<FranchiseId, string>>;
}

export interface RoomCreateParams {
  roomMode: LobbyRoomMode;
  presetMode: AuctionPresetMode;
  displayName: string;
  preferredTeam?: FranchiseId;
  rtmEnabled?: boolean;
  roomCode?: string;
}

export type StateListener = (state: AuctionState) => void;
export type PublicRoomsListener = (rooms: PublicRoomListing[]) => void;

/**
 * Backend-agnostic RoomTransport interface.
 * Implemented locally by `LocalSimulationTransport` for offline/AI play;
 * swap in a PartyKit / Supabase Realtime / WebSocket adapter without changing UI components.
 */
export interface RoomTransport {
  readonly transportKind: 'local-simulation' | 'websocket' | 'partykit' | 'supabase';
  getState(): AuctionState | null;
  subscribe(listener: StateListener): () => void;
  dispatch(action: AuctionAction): void;
  createRoom(params: RoomCreateParams): AuctionState;
  joinRoomByCode(code: string, displayName: string): AuctionState;
  getPublicRooms(): PublicRoomListing[];
  subscribePublicRooms(listener: PublicRoomsListener): () => void;
  joinPublicRoom(roomId: string, displayName: string): AuctionState;
  simulatePeerJoin(teamId: FranchiseId, peerName: string): void;
  destroy(): void;
}
