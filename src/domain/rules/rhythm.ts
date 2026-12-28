/** идёт ли ритм-пак и какой режим */
import { PACKS } from '../content/packs';
import { game, settings } from '../state/state';

export const isRhythm = () => !!PACKS[game.pack].rhythm;

export const rhythmMode = () => settings.rhythmMode;
