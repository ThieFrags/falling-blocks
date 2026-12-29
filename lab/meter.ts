/** индикатор уровня: что уходит в колонки и нет ли перегрузки */
import { audio } from '../src/infrastructure/audio/state';

const WINDOW = 8192; // отсчётов: с запасом на долгий кадр, чтобы не пропустить короткий пик

export const meter = {
  level: 0, // пик за последние мгновения
  peak: 0, // самый громкий с последнего сброса; 1 это 0 дБ, выше звук хрипит
  peakAt: '', // где он был
};

export const wave = new Float32Array(WINDOW);
let analyser: AnalyserNode | null = null;

// Слушаем там же, где игра отдаёт звук: музыка после фильтра и все эффекты вместе.
export function connectMeter() {
  const { ctx } = audio;
  if (!ctx || analyser) return;
  analyser = ctx.createAnalyser();
  analyser.fftSize = WINDOW;
  audio.filter.connect(analyser);
  audio.sfxBus.connect(analyser);
}

export function readMeter(place: () => string) {
  if (!analyser) return;
  analyser.getFloatTimeDomainData(wave);
  meter.level = wave.reduce((max, v) => Math.max(max, Math.abs(v)), 0);
  if (meter.level > meter.peak) Object.assign(meter, { peak: meter.level, peakAt: place() });
}

export const resetPeak = () => Object.assign(meter, { peak: 0, peakAt: '' });

const SILENCE_DB = -60;
export const toDb = (level: number) => Math.max(SILENCE_DB, 20 * Math.log10(level || 1e-6));

// 0.5 → «−6,0 дБ»
export function dbText(level: number) {
  const db = toDb(level);
  if (db === SILENCE_DB) return 'тишина';
  return `${db > 0 ? '+' : db < 0 ? '−' : ''}${Math.abs(db).toFixed(1).replace('.', ',')} дБ`;
}
