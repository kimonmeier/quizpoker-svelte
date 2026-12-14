import type { FragenPhase } from '@poker-lib/enums/FragenPhase.ts';
import type { MemberAction } from '@poker-lib/enums/MemberAction.ts';
import type { MemberStatus } from '@poker-lib/enums/MemberStatus.ts';
import type { GameCode, PlayerId } from './OpaqueTypes.ts';

export type SessionRole = 'player' | 'gamemaster' | 'viewer';

export interface ServerToClientEvents {
	/// streamId ist die VDO.Ninja Stream-ID der Kamera des Spielers
	PLAYER_JOINED: (playerId: PlayerId, name: string, streamId: string) => void;

	PLAYER_LEFT: (playerId: PlayerId) => void;

	CHIPS_CHANGED: (playerId: PlayerId, chips: number) => void;

	BET_CHANGED: (playerId: PlayerId, bet: number) => void;

	STATUS_CHANGED: (playerId: PlayerId, status: MemberStatus) => void;

	SHOW_TOAST: (playerId: PlayerId, action: MemberAction, value?: number) => void;

	CHANGE_POT: (pot: number) => void;

	DISPLAY_NEXT_QUESTION: (question: string, einheit?: string) => void;

	DISPLAY_NEXT_PHASE: (phase: FragenPhase, value?: string) => void;

	MEMBER_ISSUED_SCHAETZUNG: (playerId: PlayerId, schaetzung: number) => void;

	GIVE_PLAYER_CONTROLS: (playerId: PlayerId, minimumBet: number) => void;

	TAKE_PLAYER_CONTROLS: (playerId: PlayerId) => void;

	GAMEMASTER_LOGIN: (streamId: string) => void;

	REPORT_VISIBILITY_CHANGED: (playerId: PlayerId, visible: boolean) => void;

	SET_STREAMER_NAME: (name: string) => void;

	/// Nach jedem Verbindungsaufbau: wer die Verbindung ist. Bei einer fortgesetzten Session
	/// enthält es Raum und Rolle, sonst ist roomCode null.
	SESSION: (playerId: PlayerId, roomCode: GameCode | null, role: SessionRole | null) => void;

	/// Umschliesst das Nachspielen der History beim Beitreten: true davor, false danach.
	/// Während des Nachspielens spielt der Client keine Sounds ab.
	HISTORY_REPLAY: (replaying: boolean) => void;

	/// Nur an den Gamemaster: Vorschlag für die Blinds der nächsten Frage
	NEXT_BLINDS: (bigBlindPlayerId: PlayerId | null, bigBlindAmount: number) => void;
}
