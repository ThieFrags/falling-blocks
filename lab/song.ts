/** песня «Ритмики»: тот же порт sound, что и в партии */
import { COMBO_LAYERS } from '../src/domain/config/modes/rhythm-timing';
import { BARS, BEATS, SONG } from '../src/domain/content/song';
import { tempo } from '../src/domain/mechanics/rhythm';
import { gameSound } from '../src/infrastructure/audio/sound';
import { audio } from '../src/infrastructure/audio/state';
import { lab } from './state';

export const SONG_BARS = SONG.length * BARS, // тактов в круге песни
  SONG_CYCLES = 4; // дальше тональности повторяются, см. KEYS в content/song

const OPEN_FILTER_HZ = 20000; // как в initAudio

export const song = {
  bar: 0, // с какого такта начать или продолжить
  beat: null as number | null, // что слышно, в долях от начала песни; null: стоит или загружается
};

export const songTempo = tempo;

const heardBar = () => (song.beat === null ? song.bar : Math.max(song.bar, Math.floor(song.beat / BEATS)));

export function playSong(on: boolean) {
  if (on) {
    // после чернил срез остаётся закрытым: открывает его только планировщик фоновых мелодий
    audio.filter.frequency.value = OPEN_FILTER_HZ;
    void gameSound.startSong(song.bar, tempo());
    return;
  }
  gameSound.stopSong();
  song.bar = heardBar(); // как в партии: после паузы такт начинается заново
  song.beat = null;
}

export function seekSong(bar: number) {
  const last = SONG_BARS * SONG_CYCLES - 1;
  song.bar = Math.max(0, Math.min(last, bar));
  song.beat = null;
  if (lab.isPlaying) void gameSound.startSong(song.bar, tempo());
}

export const stepSong = (by: number) => seekSong(heardBar() + by);

// раз в кадр, как rhythmTick в игре
export function trackSong() {
  if (!lab.isPlaying) return;
  gameSound.updateSong(tempo(), COMBO_LAYERS.filter(n => lab.combo >= n).length);
  song.beat = gameSound.songPosition(performance.now());
}
