import type { FragenPhase } from '@poker-lib/enums/FragenPhase.ts';
import type { MemberAction } from '@poker-lib/enums/MemberAction.ts';
import type { MemberStatus } from '@poker-lib/enums/MemberStatus.ts';
import type { GameCode, PlayerId } from './OpaqueTypes.ts';

export type SessionRole = 'player' | 'gamemaster' | 'viewer';

export interface RoundWinner {
	playerId: PlayerId;
	/// Chips, die der Spieler aus dem Pot bekommt
	chips: number;
}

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

	/// Verbleibende und gesamte Zeit des Spielers am Zug in Sekunden, null ohne Zeitlimit
	TURN_TIMER: (remainingSeconds: number | null, totalSeconds: number) => void;

	BLINDS_SET: (dealerId: PlayerId, smallBlindId: PlayerId, bigBlindId: PlayerId) => void;

	ROUND_WON: (winners: RoundWinner[]) => void;

	/// Nur an den Spieler selbst: seine Schätzung ist beim Server angekommen
	SCHAETZUNG_ACCEPTED: (schaetzung: number) => void;

	/// Nur an den Gamemaster: die Einstellungen des Raums
	GAME_SETTINGS: (automaticPhaseChanging: boolean, turnSeconds: number) => void;

	GAMEMASTER_LOGIN: (streamId: string) => void;

	REPORT_VISIBILITY_CHANGED: (playerId: PlayerId, visible: boolean) => void;

	/// playerId ist null für die Kamera des Gamemasters
	CAMERA_MIRRORED: (playerId: PlayerId | null, mirrored: boolean) => void;

	SET_STREAMER_NAME: (name: string) => void;

	/// Nach jedem Verbindungsaufbau: wer die Verbindung ist. Bei einer fortgesetzten Session
	/// enthält es Raum und Rolle, sonst ist roomCode null.
	SESSION: (playerId: PlayerId, roomCode: GameCode | null, role: SessionRole | null) => void;

	/// Dieselbe Session wurde mit einer neueren Verbindung fortgesetzt, z.B. in einem duplizierten
	/// Tab. Der Server trennt danach diese Verbindung.
	SESSION_REPLACED: () => void;

	/// Umschliesst das Nachspielen der History beim Beitreten: true davor, false danach.
	/// Während des Nachspielens spielt der Client keine Sounds ab.
	HISTORY_REPLAY: (replaying: boolean) => void;

	/// Nur an den Gamemaster: Vorschlag für die Blinds der nächsten Frage
	NEXT_BLINDS: (bigBlindPlayerId: PlayerId | null, bigBlindAmount: number) => void;
}
