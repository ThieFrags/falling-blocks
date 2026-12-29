/** плеер стенда: фоновая мелодия или песня «Ритмики», что выбрано */
import type { TrackKey } from '../src/domain/types';
import { hasCurse } from '../src/domain/rules/boss';
import { game } from '../src/domain/state/state';
import { barInfo, BARS as PART_BARS, BEATS } from '../src/domain/content/song';
import { THROWABLES } from '../src/domain/content/bosses';
import { initAudio } from '../src/infrastructure/audio/synth';
import {
  BAR,
  BEAT,
  isRaging,
  melody,
  openMelody,
  placeTrack,
  playMelody,
  seekMelody,
  trackMelody,
} from './melody';
import { connectMeter, resetPeak } from './meter';
import { SONG_BARS, playSong, song, stepSong, trackSong } from './song';
import { lab } from './state';
import { SONG_TRACK } from './tracks';

export const isSong = () => lab.track === SONG_TRACK;

// предметы боссов, которые меняют музыку, см. music/player
export const MUSIC_CURSES = ['ink', 'lamp', 'vinyl', 'mic'] as const;

// браузер разрешает звук только после нажатия
export function openAudio() {
  initAudio();
  connectMeter();
}

export function setPlaying(on: boolean) {
  openAudio();
  (isSong() ? playSong : playMelody)(on);
  lab.isPlaying = on;
}

export const togglePlaying = () => setPlaying(!lab.isPlaying);

export function selectTrack(track: TrackKey) {
  if (track === lab.track) return;
  const wasPlaying = lab.isPlaying;
  if (wasPlaying) setPlaying(false);
  lab.track = track;
  openMelody();
  resetPeak(); // у каждой мелодии свой пик
  history.replaceState(null, '', `#${track}`); // после правки кода страница перезагрузится на той же мелодии
  if (wasPlaying) setPlaying(true);
}

export function stepBar(by: number) {
  if (isSong()) stepSong(by);
  else seekMelody((Math.floor(melody.step / BAR) + by) * BAR);
}

export function setVariant(on: boolean) {
  lab.useVariant = on;
  placeTrack();
}

export function trackPlace() {
  if (isSong()) trackSong();
  else trackMelody();
}

// «такт 5, доля 3»
export function placeText() {
  if (!isSong())
    return `такт ${Math.floor(melody.step / BAR) + 1}, доля ${Math.floor((melody.step % BAR) / BEAT) + 1}`;
  const beat = song.beat ?? song.bar * BEATS;
  if (beat < song.bar * BEATS) return `отсчёт к такту ${(song.bar % SONG_BARS) + 1}`;
  const bar = Math.floor(beat / BEATS);
  return `такт ${(bar % SONG_BARS) + 1}, доля ${Math.floor(beat % BEATS) + 1}`;
}

// «Галоп», 2-й такт части, круг 1
export function songPartText() {
  const { section, bar, cycle } = barInfo(Math.max(song.bar, Math.floor((song.beat ?? 0) / BEATS)));
  return `«${section.name}», такт ${bar + 1} из ${PART_BARS}, круг ${cycle + 1}`;
}

// всё, от чего зависит, как звучит это место: «уровень 4, ярость, чернила»
export function conditionsText() {
  return [
    ...(isSong() ? [songPartText(), `комбо ${lab.combo}`] : []),
    `уровень ${game.level}`,
    ...(isRaging() ? ['ярость'] : []),
    ...MUSIC_CURSES.filter(hasCurse).map(kind => THROWABLES[kind].name.toLowerCase()),
    ...(lab.useVariant ? ['вариант'] : []),
  ].join(', ');
}
