import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FragenPhase } from '@poker-lib/enums/FragenPhase.ts';
import type { PlayerId } from '@poker-lib/message/OpaqueTypes.ts';
import { TestTable } from './TestTable.ts';

function startRound(names: string[], bigBlind: string, turnSeconds = 0): TestTable {
	const table = new TestTable(names);
	table.gameMaster.send('SET_TURN_SECONDS', table.room, turnSeconds);
	table.playQuestion(bigBlind);
	table.gameMaster.send('CHANGE_PHASE', table.room, FragenPhase.RUNDE_1);
	return table;
}

describe('Zug-Timer', () => {
	beforeEach(() => {
		vi.useFakeTimers();
	});
	afterEach(() => {
		vi.useRealTimers();
	});

	it('foldet, wenn ein Einsatz offen ist, und checkt sonst', () => {
		const table = startRound(['a', 'b', 'c'], 'b', 30);
		expect(table.player('a').last('TURN_TIMER')).toEqual([30, 30]);

		vi.advanceTimersByTime(29_000);
		expect(table.inControl).toBe('c');
		vi.advanceTimersByTime(1_000);
		expect(table.inControl).toBe('a');
		expect(table.gameMaster.last('STATUS_CHANGED')?.[0]).toBe('c');

		table.player('a').send('CALL');
		vi.advanceTimersByTime(30_000);
		expect(table.phase).toBe(FragenPhase.RUNDE_2);
		expect(table.game.playerManager.getPlayingPlayers(table.room)).toHaveLength(2);
	});

	it('beginnt bei jedem Zug neu', () => {
		const table = startRound(['a', 'b'], 'b', 30);
		vi.advanceTimersByTime(20_000);
		table.player('a').send('CALL');
		vi.advanceTimersByTime(20_000);
		expect(table.inControl).toBe('b');
	});

	it('läuft ohne Zeitlimit nicht ab und lässt sich ausschalten', () => {
		const table = startRound(['a', 'b'], 'b');
		expect(table.player('a').last('TURN_TIMER')).toBeUndefined();

		table.gameMaster.send('SET_TURN_SECONDS', table.room, 30);
		table.player('a').send('CALL');
		table.gameMaster.send('SET_TURN_SECONDS', table.room, 0);
		vi.advanceTimersByTime(60_000);
		expect(table.inControl).toBe('b');
		expect(table.player('a').last('TURN_TIMER')).toEqual([null, 0]);
	});

	it('lässt sich nur vom Gamemaster einstellen', () => {
		const table = new TestTable(['a', 'b']);
		table.player('a').send('SET_TURN_SECONDS', table.room, 5);
		table.gameMaster.send('SET_TURN_SECONDS', table.room, 100_000);
		expect(table.game.controlsManager.getTurnSeconds(table.room)).toBe(0);
	});
});

describe('Blinds und Gewinner', () => {
	it('meldet Dealer, Small Blind und Big Blind', () => {
		const table = new TestTable(['a', 'b', 'c', 'd']);
		table.playQuestion('d');
		expect(table.player('a').last('BLINDS_SET')).toEqual(['b', 'c', 'd']);
	});

	it('macht zu zweit den Small Blind zum Dealer', () => {
		const table = new TestTable(['a', 'b']);
		table.playQuestion('b');
		expect(table.player('a').last('BLINDS_SET')).toEqual(['a', 'a', 'b']);
	});

	it('meldet den Gewinner mit dem Pot', () => {
		const table = startRound(['a', 'b'], 'b');
		table.player('a').send('FOLD');
		table.gameMaster.send('DRAW_WINNER', table.room);
		expect(table.player('a').last('ROUND_WON')).toEqual([[{ playerId: 'b', chips: 150 }]]);
	});

	it('meldet bei Gleichstand beide Gewinner', () => {
		const table = new TestTable(['a', 'b', 'c']);
		table.playQuestion('b');
		table.player('a').send('SCHAETZUNG_ABGEBEN', 900);
		table.player('b').send('SCHAETZUNG_ABGEBEN', 1100);
		table.gameMaster.send('CHANGE_PHASE', table.room, FragenPhase.ANTWORT);
		table.player('c').send('CALL');
		table.player('a').send('CALL');
		table.player('b').send('CHECK');
		table.gameMaster.send('DRAW_WINNER', table.room);

		expect(table.gameMaster.last('ROUND_WON')).toEqual([
			[
				{ playerId: 'a', chips: 150 },
				{ playerId: 'b', chips: 150 }
			]
		]);
	});
});

describe('Gespiegelte Kamera', () => {
	it('wird an alle verteilt, auch an später Dazugekommene', () => {
		const table = new TestTable(['a', 'b']);
		table.player('a').send('SET_CAMERA_MIRRORED', true);
		table.gameMaster.send('SET_CAMERA_MIRRORED', true);

		expect(table.player('b').eventsOf('CAMERA_MIRRORED')).toEqual([
			['a', true],
			[null, true]
		]);
		expect(table.join('c').eventsOf('CAMERA_MIRRORED')).toEqual([
			['a', true],
			[null, true]
		]);
	});

	it('wird nur bei Änderungen verteilt und nicht von Zuschauern', () => {
		const table = new TestTable(['a', 'b']);
		const viewer = table.connect('v', 'v'.repeat(32));
		viewer.send('PUBLIC_CONNECTING', table.room, () => {});
		viewer.send('SET_CAMERA_MIRRORED', true);
		table.player('a').send('SET_CAMERA_MIRRORED', false);
		table.player('a').send('SET_CAMERA_MIRRORED', 'ja' as unknown as boolean);
		expect(table.player('b').eventsOf('CAMERA_MIRRORED')).toEqual([]);
	});
});

describe('Neuladen', () => {
	it('übernimmt die Session, auch wenn der Server den Abbruch noch nicht bemerkt hat', () => {
		vi.useFakeTimers();
		const table = new TestTable(['a', 'b'], 60_000);
		const old = table.gameMaster;

		const again = table.connect('neu', 'g'.repeat(32));
		expect(again.id).toBe('gamemaster');
		expect(again.last('SESSION')).toEqual(['gamemaster', table.room, 'gamemaster']);
		expect(old.last('SESSION_REPLACED')).toEqual([]);
		expect(old.rooms.size).toBe(0);

		// Das verspätete Ende der alten Verbindung darf die neue nicht entfernen
		vi.advanceTimersByTime(120_000);
		vi.useRealTimers();
		expect(table.game.playerManager.isGameMaster('gamemaster' as PlayerId, table.room)).toBe(true);
	});

	it('gibt dem Spieler seine Schätzung zurück, ohne sie anderen zu zeigen', () => {
		const table = new TestTable(['a', 'b'], 60_000);
		table.playQuestion('b');
		table.player('a').send('SCHAETZUNG_ABGEBEN', 900);
		expect(table.player('a').last('SCHAETZUNG_ACCEPTED')).toEqual([900]);
		expect(table.player('b').last('SCHAETZUNG_ACCEPTED')).toBeUndefined();

		table.player('a').disconnect();
		const again = table.connect('neu', 'a'.repeat(32));
		expect(again.id).toBe('a');
		expect(again.last('SCHAETZUNG_ACCEPTED')).toEqual([900]);
		expect(again.last('MEMBER_ISSUED_SCHAETZUNG')).toBeUndefined();
	});

	it('gibt dem Gamemaster Einstellungen, Schätzungen und den Blind-Vorschlag zurück', () => {
		const table = new TestTable(['a', 'b'], 60_000);
		table.gameMaster.send('CHANGE_AUTOMATIC_PHASE_CHANGING', table.room, false);
		table.gameMaster.send('SET_TURN_SECONDS', table.room, 45);
		table.playQuestion('b');
		table.player('a').send('SCHAETZUNG_ABGEBEN', 900);
		table.game.controlsManager.givePlayerControlsByGameMaster(table.room, 'b' as PlayerId);
		table.player('b').send('FOLD');
		table.gameMaster.send('DRAW_WINNER', table.room);

		table.gameMaster.disconnect();
		const again = table.connect('neu', 'g'.repeat(32));
		expect(again.last('GAME_SETTINGS')).toEqual([false, 45]);
		expect(again.last('MEMBER_ISSUED_SCHAETZUNG')).toEqual(['a', 900]);
		expect(again.last('NEXT_BLINDS')).toEqual(['a', 200]);
	});
});
