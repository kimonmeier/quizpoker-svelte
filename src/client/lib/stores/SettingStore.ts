import { persisted } from './Persisted';

export const videoActivated = persisted<boolean>('quizpoker-video', false);
