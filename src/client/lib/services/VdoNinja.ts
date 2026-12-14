/// Baut die VDO.Ninja-Links aus den Stream-IDs, die der Server vergibt.
/// Alle Parameter stehen hier, damit Qualität und CPU-Last an einer Stelle einstellbar sind.
/// Doku: https://docs.vdo.ninja/advanced-settings
const BASE_URL = 'https://vdo.ninja/';

/// Sender: die eigene Kamera, ohne Auswahl von Bildschirmfreigabe und ohne Start-Button
const PUSH_PARAMS = ['webcam', 'autostart', 'cleanoutput'];

/// Empfänger: nur das Bild, ohne Bedienelemente
const VIEW_PARAMS = [
	'cleanoutput',
	'transparent',
	'as',
	'videobitrate=6000',
	'deafen',
	'noaudioprocessing'
];

function buildUrl(mode: 'push' | 'view', streamId: string, params: string[]): string {
	return `${BASE_URL}?${mode}=${encodeURIComponent(streamId)}&${params.join('&')}`;
}

export function pushUrl(streamId: string): string {
	return buildUrl('push', streamId, PUSH_PARAMS);
}

export function viewUrl(streamId: string): string {
	return buildUrl('view', streamId, VIEW_PARAMS);
}
