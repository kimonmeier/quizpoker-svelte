import { describe, expect, it } from 'vitest';
import { getBoardSeat, getSeats, TABLE_ROWS, type Seat } from './TableLayout';

const cells = (seat: Seat) =>
	Array.from({ length: seat.rowSpan }, (_, i) => `${seat.column}/${seat.rowStart + i}`);

describe('Sitzplätze', () => {
	it.each([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])(
		'überschneiden sich nicht bei %i Spielern',
		(count) => {
			const seats = getSeats(count);
			expect(seats).toHaveLength(count);

			const used = [...seats, getBoardSeat(count)].flatMap(cells);
			expect(new Set(used).size).toBe(used.length);
			seats.forEach((x) => expect(x.rowStart + x.rowSpan - 1).toBeLessThanOrEqual(TABLE_ROWS));
		}
	);

	it('laufen im Uhrzeigersinn', () => {
		expect(getSeats(5).map((x) => [x.column, x.rowStart])).toEqual([
			[1, 31],
			[1, 1],
			[2, 1],
			[3, 1],
			[3, 31]
		]);
	});
});
