/// Baut die VDO.Ninja-Links aus den Stream-IDs, die der Server vergibt.
/// Alle Parameter stehen hier, damit Qualität und CPU-Last an einer Stelle einstellbar sind.
/// Doku: https://docs.vdo.ninja/advanced-settings
const BASE_URL = 'https://vdo.ninja/';

/// Meshcast schickt das Bild über einen Server von VDO.Ninja, der es an alle Empfänger
/// verteilt. Der Sender kodiert dann nur noch einmal statt einmal pro Empfänger, das ist der
/// grösste Hebel gegen CPU-Last beim Senden. Kostet etwas Latenz, und das Bild läuft über
/// fremde Server. Auf false setzen, um wieder direkt (Peer-to-Peer) zu senden.
/// https://docs.vdo.ninja/advanced-settings/meshcast-parameters/and-meshcast
const USE_MESHCAST = true;

/// Sender: die eigene Kamera, ohne Auswahl von Bildschirmfreigabe und ohne Start-Button
const PUSH_PARAMS = [
	'webcam',
	'autostart',
	'cleanoutput',
	// Die Vorschau zeigt dasselbe Bild, das auch die anderen sehen. Gespiegelt wird im
	// VodNinjaWrapper, dann muss der Stream dafür nicht neu starten.
	'mirror=0',
	// 720p reicht für die Kacheln im Overlay, 1080p kostet deutlich mehr beim Kodieren
	'quality=1',
	'maxframerate=30',
	// Obergrenze pro ausgehendem Stream in kbps, kein Empfänger bekommt mehr
	'maxvideobitrate=2500',
	...(USE_MESHCAST ? ['meshcast'] : [])
];

/// Empfänger: nur das Bild, ohne Bedienelemente und ohne Ton
const VIEW_PARAMS = [
	'cleanoutput',
	'transparent',
	'as',
	// Ton wird nicht gebraucht, das spart das Dekodieren
	'noaudio',
	// H264 wird meist von der Hardware dekodiert
	'codec=h264'
];

function buildUrl(mode: 'push' | 'view', streamId: string, params: string[]): string {
	return `${BASE_URL}?${mode}=${encodeURIComponent(streamId)}&${params.join('&')}`;
}

/// camera ist der Name der Kamera, leer für die Standardkamera. Ist sie nicht angeschlossen,
/// nimmt VDO.Ninja eine andere.
export function pushUrl(streamId: string, camera: string): string {
	const cameraParams = camera ? [`videodevice=${encodeURIComponent(camera)}`] : [];
	return buildUrl('push', streamId, [...PUSH_PARAMS, ...cameraParams]);
}

export function viewUrl(streamId: string): string {
	return buildUrl('view', streamId, VIEW_PARAMS);
}
