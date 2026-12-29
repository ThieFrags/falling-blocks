/** настройки игрока: начальные значения и границы ползунков, все режимы */
interface SliderRange {
  start: number;
  min: number;
  max: number;
  step: number;
}

// громкость, проценты
export const VOLUME_PERCENT: SliderRange = { start: 50, min: 0, max: 100, step: 5 };

// задержка звука, мс: и ползунок, и настройка на слух
export const AUDIO_DELAY_MS: SliderRange = { start: 0, min: -100, max: 250, step: 10 };

// удержание клавиш: das, arr и dcd в мс, sdf во сколько раз быстрее обычного падения
export const KEY_HOLD = {
  das: { start: 150, min: 50, max: 300, step: 10 },
  arr: { start: 30, min: 0, max: 100, step: 5 },
  sdf: { start: 20, min: 5, max: 41, step: 1 },
  dcd: { start: 0, min: 0, max: 300, step: 10 },
} satisfies Record<string, SliderRange>;

// sdf больше этого значит «сразу на дно», в настройках это ∞
export const SDF_LIMIT = 40;
