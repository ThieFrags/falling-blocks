/** порт sound: музыка, песня и её часы */
import type { Sound } from '../../domain/ports/ports';
import { beatMs, loadSong, songPosition, startSong, stopSong, updateSong } from './song/song-player';
import { audio } from './state';
import { initAudio } from './synth';

export const gameSound: Sound = {
  unlock: initAudio,
  setTrack(track) {
    audio.track = track;
    audio.step = 0;
  },
  loadSong() {
    loadSong().catch(() => {}); // не вышло: startSong попробует ещё раз и сам решит, что делать
  },
  startSong,
  stopSong,
  updateSong,
  songPosition,
  beatMs,
};
