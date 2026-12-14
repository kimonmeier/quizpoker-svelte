import type { MemberStatus } from '@poker-lib/enums/MemberStatus.ts';
import type { GameCode, PlayerId } from '@poker-lib/message/OpaqueTypes.ts';

export interface Player {
	playerId: PlayerId;
	name: string;
	/// VDO.Ninja Stream-ID, vom Server vergeben
	streamId: string;
	roomCode: GameCode;
	status: MemberStatus;
}
