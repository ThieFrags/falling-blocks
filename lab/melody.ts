/** фоновые мелодии: играет планировщик игры, стенд задаёт ему состояние и следит за нотами */
import type { ThrowKind } from '../src/domain/types';
import { boss, game } from '../src/domain/state/state';
import { hasCurse, isEnraged } from '../src/domain/rules/boss';
import { STEPS } from '../src/infrastructure/audio/music/player';
import { TRACKS } from '../src/infrastructure/audio/music/tracks';
import { heardAt, sampleClock } from '../src/infrastructure/audio/song/heard';
import { gameSound } from '../src/infrastructure/audio/sound';
import { audio } from '../src/infrastructure/audio/state';
import { type Loop, lab } from './state';
import { GAME_TRACKS, bossOf } from './tracks';
import { VARIANTS } from './variants';

export const BEAT = 4, // шестнадцатых в доле
  BAR = BEAT * 4,
  BARS = STEPS / BAR;

const GAP_STEPS = BAR / 2, // тишина между повторами отрезка
  FADE_SECONDS = 0.01,
  FORGET_MS = 1000; // через сколько отключить стихший заход

export const melody = {
  step: 0, // какую шестнадцатую мелодии слышно
  bpm: null as number | null, // темп последней ноты; null, пока её не было
};

let coming: { at: number; step: number; bpm: number }[] = []; // ноты, которые поставлены, но ещё не прозвучали

// Всё, что прозвучало с последней перемотки, идёт через свой узел: на паузе и перемотке обрываем и хвосты,
// иначе аккорд на пять секунд звучал бы поверх нового места. На громкость узел не влияет.
let take: GainNode | null = null;
let isOutdated = false; // включили другой вариант: прежний умолкнет на первой новой ноте

function cut(at: number) {
  const old = take;
  if (!old) return;
  take = null;
  old.gain.setTargetAtTime(0, at, FADE_SECONDS);
  setTimeout(() => old.disconnect(), FORGET_MS);
}

function openTake() {
  take = audio.ctx!.createGain();
  take.connect(audio.musicBus);
  return take;
}

// Пластинка играет мелодию с конца: место в мелодии ↔ номер шага планировщика. Работает в обе стороны.
const mirrored = (step: number) => (hasCurse('vinyl') ? STEPS - 1 - step : step);

const firstStep = ({ from }: Loop) => from * BAR;
const lastStep = ({ to }: Loop) => to * BAR + BAR - 1;

function jumpBack(loop: Loop, step: number, dur: number) {
  const [start, end] = hasCurse('vinyl')
    ? [lastStep(loop), firstStep(loop)]
    : [firstStep(loop), lastStep(loop)];
  if (step !== end) return;
  audio.step = mirrored(start) - 1; // планировщик сам прибавит шаг и длину ноты
  if (lab.loopGap) audio.nextAt += dur * GAP_STEPS;
}

// Записываем мелодию в таблицу игры вместе со слежкой: сами ноты, темп, ярость и помехи считает игра.
export function placeTrack() {
  const { track } = lab;
  if (track === 'rhythm') return; // песня «Ритмики», её играет song
  const source = (lab.useVariant && VARIANTS.tracks[track]) || GAME_TRACKS[track];
  if (!source) return;
  const [bpm, play] = source;
  isOutdated = true;
  TRACKS[track] = [
    bpm,
    (t, step, dur, rage) => {
      if (isOutdated) cut(t);
      isOutdated = false;
      const bus = audio.musicBus;
      audio.musicBus = take ?? openTake();
      try {
        play(t, step, dur, rage);
      } finally {
        audio.musicBus = bus;
      }
      coming.push({ at: t, step, bpm: 60 / dur / BEAT });
      if (lab.loop) jumpBack(lab.loop, step, dur);
    },
  ];
}

export function seekMelody(step: number) {
  if (audio.ctx) cut(audio.ctx.currentTime);
  coming = [];
  melody.step = (step + STEPS) % STEPS;
  audio.step = mirrored(melody.step);
  audio.nextAt = 0;
}

export function playMelody(on: boolean) {
  seekMelody(melody.step); // продолжаем с того, что было слышно, а не с поставленного наперёд
  game.state = on ? 'play' : 'pause';
}

export function openMelody() {
  gameSound.setTrack(lab.track);
  // новый бой: босс здоров, помех нет
  Object.assign(boss, { key: bossOf(lab.track), maxHp: 1, hp: 1, curses: {} });
  Object.assign(lab, { loop: null });
  Object.assign(melody, { bpm: null });
  seekMelody(0);
  placeTrack();
}

export function setLoop(next: Loop | null) {
  const loop = next?.from === 0 && next.to === BARS - 1 ? null : next;
  lab.loop = loop;
  if (loop) seekMelody(hasCurse('vinyl') ? lastStep(loop) : firstStep(loop));
}

// какие шестнадцатые звучат с отрезком loop
export function isInLoop(step: number, loop: Loop | null) {
  if (!loop) return true;
  const bar = Math.floor(step / BAR);
  return loop.from <= loop.to ? bar >= loop.from && bar <= loop.to : bar >= loop.from || bar <= loop.to;
}

export const setRage = (on: boolean) => void (boss.hp = on ? 0 : boss.maxHp);
export const isRaging = isEnraged;

export function setCurse(kind: ThrowKind, on: boolean) {
  boss.curses[kind] = on ? Infinity : 0;
  // пластинка переворачивает место: возвращаемся в отрезок, если он выбран
  if (kind === 'vinyl' && lab.loop) setLoop(lab.loop);
}

// раз в кадр: какая из поставленных нот уже слышна
export function trackMelody() {
  sampleClock();
  const now = heardAt(performance.now()) ?? audio.ctx?.currentTime ?? 0;
  while (coming.length && coming[0].at <= now) {
    const { step, bpm } = coming.shift()!;
    Object.assign(melody, { step, bpm });
  }
}
