import { persisted } from './Persisted';

export const videoActivated = persisted<boolean>('quizpoker-video', false);
/// Name der gewählten Kamera, leer für die Standardkamera
export const cameraLabel = persisted<string>('quizpoker-camera', '');
/// Die eigene Kamera für alle gespiegelt zeigen
export const cameraMirrored = persisted<boolean>('quizpoker-camera-mirrored', false);
