/** идёт ли «Ритмика» и какой режим */
import { game, settings } from '../state/state';

export const isRhythm = () => game.mode === 'rhythm';

export const rhythmMode = () => settings.rhythmMode;
