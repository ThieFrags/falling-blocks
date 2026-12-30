/** договор звука легендарного босса: музыка по фазам и звуки на события боя */
import type { AnyBattle } from '../../../domain/arena/battle';
import type { CommonCueId } from './common-cues';

export interface LegendStep {
  t: number; // когда играть, по часам звука
  i: number; // номер шестнадцатой в круге, от 0 до STEPS - 1
  dur: number; // длина шестнадцатой, секунды
  phase: number; // с нуля
  tension: number; // от 0 до 1: насколько сейчас опасно, считает tension()
}

export interface LegendCue {
  name: string; // подпись кнопки на стенде
  play: (t: number, power: number) => void; // только в audio.sfxBus; power обычно 1, у рядов их число
}

export interface CueOptions {
  power?: number;
  delayMs?: number; // по времени боя: замедление стенда растянет и её
}
export type PlayCue<K extends string = string> = (id: K | CommonCueId, options?: CueOptions) => void;

// K: свои звуки босса
export interface LegendSound<B extends AnyBattle = AnyBattle, K extends string = string> {
  bpm: number[]; // темп каждой фазы
  breathMs?: number; // тишина перед музыкой новой фазы: слышен её звук; по умолчанию BREATH_MS
  step: (step: LegendStep) => void; // ноты одной шестнадцатой, в audio.musicBus
  tension?: (battle: B) => number;
  cues: Record<K, LegendCue>;
  // событие боя; true: босс озвучил его сам, общий звук не нужен
  react: (battle: B, event: B['events'][number], play: PlayCue<K>) => boolean;
}
