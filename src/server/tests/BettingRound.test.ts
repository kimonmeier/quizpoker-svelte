import { describe, expect, it } from 'vitest';
import { FragenPhase } from '@poker-lib/enums/FragenPhase.ts';
import type { PlayerId } from '@poker-lib/message/OpaqueTypes.ts';
import { TestTable } from './TestTable.ts';

/// Startet eine Frage und die erste Setzrunde. Bei Big Blind b beginnt der Spieler nach b.
function startRound(names: string[], bigBlind = 'b'): TestTable {
	const table = new TestTable(names);
	table.playQuestion(bigBlind);
	table.gameMaster.send('CHANGE_PHASE', table.room, FragenPhase.RUNDE_1);
	return table;
}

describe('Setzrunde', () => {
	it('beginnt nach dem Big Blind und wechselt danach automatisch die Phase', () => {
		const table = startRound(['a', 'b', 'c']);
		expect(table.pot).toBe(150);

		for (const name of ['c', 'a']) {
			expect(table.inControl).toBe(name);
			table.player(name).send('CALL');
		}
		table.player('b').send('CHECK');

		expect(table.pot).toBe(300);
		expect(table.phase).toBe(FragenPhase.RUNDE_2);
		expect(table.inControl).toBe('c');
	});

	it('wechselt die Phase nicht, wenn der Gamemaster das ausgeschaltet hat', () => {
		const table = startRound(['a', 'b']);
		table.gameMaster.send('CHANGE_AUTOMATIC_PHASE_CHANGING', table.room, false);

		table.player('a').send('CALL');
		table.player('b').send('CHECK');

		expect(table.phase).toBe(FragenPhase.RUNDE_1);
		expect(table.inControl).toBeNull();
	});

	it('läuft nach einem Raise noch einmal bis zum Spieler vor dem Raise', () => {
		const table = startRound(['a', 'b', 'c']);
		table.player('c').send('CALL');
		table.player('a').send('RAISE', 300);
		table.player('b').send('CALL');
		expect(table.inControl).toBe('c');
		table.player('c').send('CALL');

		expect(table.phase).toBe(FragenPhase.RUNDE_2);
	});

	it('endet auch nach einem All-in-Raise', () => {
		const table = startRound(['a', 'b', 'c']);
		table.gameMaster.send('UPDATE_PLAYER_CHIPS', table.room, 'c' as PlayerId, 1000);
		table.player('c').send('RAISE', 1000);
		table.player('a').send('CALL');
		table.player('b').send('CALL');

		expect(table.phase).toBe(FragenPhase.RUNDE_2);
		// In der nächsten Runde setzen nur noch die Spieler mit Chips
		expect(table.inControl).toBe('a');
	});

	it('gibt niemandem den Zug, wenn höchstens einer noch setzen kann', () => {
		const table = startRound(['a', 'b']);
		table.gameMaster.send('UPDATE_PLAYER_CHIPS', table.room, 'a' as PlayerId, 1000);
		table.player('a').send('RAISE', 1000);
		table.player('b').send('CALL');

		expect(table.phase).toBe(FragenPhase.RUNDE_2);
		expect(table.inControl).toBeNull();
	});

	it('gibt dem letzten Spieler nach einem Fold keinen Zug mehr', () => {
		const table = startRound(['a', 'b']);
		table.player('a').send('FOLD');
		expect(table.inControl).toBeNull();

		table.gameMaster.send('CHANGE_PHASE', table.room, FragenPhase.ANTWORT);
		expect(table.inControl).toBeNull();
	});

	it('geht weiter, wenn der Spieler am Zug das Spiel verlässt', () => {
		const table = startRound(['a', 'b', 'c']);
		table.player('c').disconnect();
		expect(table.inControl).toBe('a');

		table.player('a').send('CALL');
		table.player('b').send('CHECK');
		expect(table.phase).toBe(FragenPhase.RUNDE_2);
	});

	it('endet auch, wenn der Spieler geht, der zuletzt erhöht hat', () => {
		const table = startRound(['a', 'b', 'c']);
		table.player('c').send('RAISE', 300);
		table.player('c').disconnect();
		table.player('a').send('CALL');
		table.player('b').send('CALL');

		expect(table.phase).toBe(FragenPhase.RUNDE_2);
	});

	it('lehnt Aktionen von Spielern ab, die nicht am Zug sind', () => {
		const table = startRound(['a', 'b', 'c']);
		table.player('b').send('RAISE', 5000);
		table.player('a').send('FOLD');

		expect(table.pot).toBe(150);
		expect(table.inControl).toBe('c');
	});
});

describe('Gewinner', () => {
	it('bekommt den Pot, wenn seine Schätzung am nächsten liegt', () => {
		const table = new TestTable(['a', 'b']);
		table.playQuestion('b');
		table.player('a').send('SCHAETZUNG_ABGEBEN', 900);
		table.player('b').send('SCHAETZUNG_ABGEBEN', 5000);
		table.gameMaster.send('CHANGE_PHASE', table.room, FragenPhase.RUNDE_1);
		for (let i = 0; i < 3; i++) {
			table.player('a').send(i == 0 ? 'CALL' : 'CHECK');
			table.player('b').send('CHECK');
		}

		expect(table.phase).toBe(FragenPhase.ANTWORT);
		table.gameMaster.send('DRAW_WINNER', table.room);

		expect(table.chips('a')).toBe(10_100);
		expect(table.chips('b')).toBe(9_900);
		expect(table.pot).toBe(0);
	});

	it('bekommt den ganzen Pot, wenn alle anderen gefoldet haben', () => {
		const table = startRound(['a', 'b', 'c']);
		table.player('c').send('RAISE', 500);
		table.player('a').send('FOLD');
		table.player('b').send('FOLD');
		table.gameMaster.send('DRAW_WINNER', table.room);

		expect(table.chips('c')).toBe(10_150);
	});

	it('lässt den Big Blind mit jeder Frage steigen', () => {
		const table = startRound(['a', 'b']);
		table.player('a').send('FOLD');
		table.gameMaster.send('DRAW_WINNER', table.room);
		expect(table.gameMaster.last('NEXT_BLINDS')).toEqual(['a', 200]);

		table.playQuestion('a', 100);
		expect(table.pot).toBe(300);
	});
});
