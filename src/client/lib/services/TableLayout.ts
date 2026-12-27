/// Zeilen des Rasters. Teilbar durch 1 bis 6 Karten pro Seite.
export const TABLE_ROWS = 60;
/// So viele Zeilen bekommt die Karte über dem Spielfeld
const TOP_CARD_ROWS = 24;

export interface Seat {
	column: 1 | 2 | 3;
	rowStart: number;
	rowSpan: number;
}

/// Verteilt die Spieler im Uhrzeigersinn um das Spielfeld: links von unten nach oben, bei
/// ungerader Anzahl einer oben in der Mitte, rechts von oben nach unten. So wandert der Zug
/// wie an einem Pokertisch immer zum Nachbarn.
export function getSeats(playerCount: number): Seat[] {
	const hasTopSeat = playerCount >= 3 && playerCount % 2 == 1;
	const perSide = Math.max(1, Math.floor(playerCount / 2));
	const rowSpan = Math.floor(TABLE_ROWS / perSide);

	return Array.from({ length: playerCount }, (_, i) => {
		if (i < perSide) {
			return { column: 1, rowStart: (perSide - 1 - i) * rowSpan + 1, rowSpan };
		}
		if (hasTopSeat && i == perSide) {
			return { column: 2, rowStart: 1, rowSpan: TOP_CARD_ROWS };
		}
		const row = i - perSide - (hasTopSeat ? 1 : 0);
		return { column: 3, rowStart: row * rowSpan + 1, rowSpan };
	});
}

/// Das Spielfeld füllt die Mitte unter der oberen Karte
export function getBoardSeat(playerCount: number): Seat {
	const top = getSeats(playerCount).some((x) => x.column == 2) ? TOP_CARD_ROWS : 0;
	return { column: 2, rowStart: top + 1, rowSpan: TABLE_ROWS - top };
}
