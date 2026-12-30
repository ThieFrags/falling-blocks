/** звук для окон и эффектов: что за каким именем */
import { bossVoice, deflectSound, itemSound, winSound } from './music/boss-tracks';
import { startCalibration } from './song/calibration';
import {
  bigBoom,
  blast,
  clickSound,
  doomSound,
  furySound,
  loseSound,
  magnetSound,
  tickSound,
  meow,
  pickaxeHits,
  prankSound,
  thud,
  waterRoar,
} from './sounds/effects';
import { setMusic, setMusicVolume, setSounds } from './music/player';
import { cartSound, laserCharge, laserHit, rainbowSound, rewindSound } from './sounds/show-sounds';
import { whySilent } from './song/song-player';

const SOUNDS = {
  thud,
  boom: bigBoom,
  doom: doomSound,
  prank: prankSound,
  deflect: deflectSound,
  win: winSound,
  magnet: magnetSound,
  hiss: () => meow(true),
  purr: () => meow(false),
  click: () => clickSound(false),
  pick: () => clickSound(true),
  fury: furySound,
  laserCharge,
  laserHit,
  rainbow: rainbowSound,
  cart: cartSound,
  rewind: rewindSound,
  tick: tickSound,
  lose: loseSound,
};

export const gameSpeaker = {
  play: (name: keyof typeof SOUNDS) => SOUNDS[name](),
  blast,
  voice: bossVoice,
  item: itemSound,
  pickaxe: pickaxeHits,
  water: waterRoar,
  setMusic,
  setSounds,
  setMusicVolume,
  whySilent,
  calibrate: startCalibration,
};
