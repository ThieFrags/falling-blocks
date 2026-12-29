/** песня ритм-паков: загрузка, запуск, место */
import { BEATS, barInfo } from '../../../domain/content/song';
import { settings } from '../../../domain/state/state';
import { heardAt, resetClock, sampleClock } from './heard';
import { createSilentClock } from './song-clock';
import { audio } from '../state';

type Song = ReturnType<typeof import('./song-band').createSong>;

const silent = createSilentClock();
let bandModule: Promise<typeof import('./song-band')> | null = null;
let song: Song | null = null;
let playing: 'song' | 'silent' | null = null;
let failed = false; // песня не загрузилась, партия идёт без неё
let launch = 0; // номер запуска: загрузка могла закончиться уже после паузы

export function loadSong() {
  bandModule ??= import('./song-band');
  // нет сети: следующая партия попробует ещё раз, а эта пойдёт без музыки
  bandModule.catch(() => (bandModule = null));
  return bandModule;
}

// с такта bar, перед ним такт отсчёта
export async function startSong(bar: number, bpm: number) {
  const id = ++launch;
  playing = null;
  failed = false;
  const startSilent = () => {
    silent.start(bar, bpm);
    playing = 'silent';
  };
  if (!audio.ctx) return startSilent();
  try {
    const { createSong } = await loadSong();
    if (id !== launch) return;
    song ??= createSong(audio.ctx, audio.musicBus);
    resetClock();
    song.start(bar, bpm);
    playing = 'song';
  } catch (error) {
    if (id !== launch) return;
    console.warn('Песня не загрузилась, ритм идёт без музыки', error);
    failed = true;
    startSilent();
  }
}

// почему песню не слышно; null, если всё в порядке
export function whySilent(): 'failed' | 'off' | null {
  if (failed) return 'failed';
  return settings.music && settings.musicVolume > 0 ? null : 'off';
}

export function stopSong() {
  launch++;
  if (playing === 'song') song!.stop();
  playing = null;
}

// вызывать каждый кадр: темп и слои вступят с нового такта
export function updateSong(bpm: number, layers: number) {
  if (playing === 'silent') silent.setTempo(bpm);
  if (playing !== 'song') return;
  sampleClock();
  song!.setTempo(bpm);
  song!.setLayers(layers);
}

// какое место песни слышно в момент ms (часы performance.now), в долях; null, пока песня не идёт
export function songPosition(ms: number): number | null {
  if (playing === 'silent') return silent.position(ms);
  const time = playing === 'song' ? heardAt(ms) : null;
  return time === null ? null : song!.position(time);
}

export function beatMs(): number {
  if (playing === 'song') return 60000 / song!.bpmAt(audio.ctx!.currentTime);
  return silent.beatMs();
}

// ближайшая восьмая и бас, который звучит: чтобы взрыв рядов попадал в песню
export function nextEighth() {
  if (playing !== 'song') return null;
  const now = audio.ctx!.currentTime;
  const place = song!.position(now);
  if (place < 0) return null;
  const eighth = Math.ceil(place * 2) / 2;
  return { time: now + ((eighth - place) * beatMs()) / 1000, root: barInfo(Math.floor(eighth / BEATS)).root };
}
