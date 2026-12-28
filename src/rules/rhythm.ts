/** идёт ли ритм-пак и какой режим */
import { PACKS } from '../data/packs';
import { game, settings } from '../core/state';

export const isRhythm = () => !!PACKS[game.pack].rhythm;

export const rhythmMode = () => settings.rhythmMode;
