/** Близнецы: выражение каждого глаза. Спокойный вид плавно тянется к состоянию боя, анимации ложатся сверху */
import type { Point } from '../../../../domain/types';
import { type Side, SIDES, otherSide } from '../../../../domain/arena/mechanics/split-field';
import {
  TWINS_PHASE,
  type TwinsBattle,
  patienceOf,
} from '../../../../domain/mechanics/legends/twins/twins-battle';
import { reducedMotion } from '../../../common/dom';
import { type Motions, easeIn, easeInOut, easeOut, mix, portion, progressOf, pulse } from '../motion';
import type { EyeLook } from './twins-eye';
import { eyePoint, inward } from './twins-layout';

type Mood = Omit<EyeLook, 'side' | 'time' | 'gazeX' | 'gazeY' | 'thrash'>;

export interface Face extends Mood {
  gazeX: number;
  gazeY: number;
  sink: number; // 0…1 и дальше: насколько глаз отплыл от поля
  reach: number; // какую долю поля прошёл его нерв
  hp: number; // для белого следа на полоске
}
export type Faces = Record<Side, Face>;

const BLINK_MS = 190,
  FOLLOW_MS = 110, // за столько глаз догоняет взглядом и меняет выражение
  SLOW_MS = 480; // так тянутся нерв, полоска и уплывающий глаз
// моргают вразнобой, пока спорят, и разом, когда заодно
const BLINK_EVERY: Record<Side, number> = { up: 4300, down: 5700 };

const CLOSED: Mood = { open: 0, angry: 0, pupil: 1, blood: 0.2, swell: 0.92, faded: 1 };

function moodOf(battle: TwinsBattle, side: Side, ignored: number): Mood {
  const { eyes, phase, status } = battle,
    { hp, maxHp } = eyes[side];
  if (!hp) return CLOSED;
  const hurt = 1 - hp / maxHp,
    isRage = phase === TWINS_PHASE.rage,
    limit = patienceOf(battle),
    wait = Math.min(1, ignored / (limit - 1)); // на последнем ходу перед толчком глаз распахнут
  if (status === 'lost')
    return { open: 1, angry: 0, pupil: 2.4, blood: 0.5, swell: isRage ? 1.16 : 1.05, faded: 0 };
  if (isRage) return { open: 0.66 + wait * 0.34, angry: 0.5, pupil: 0.62, blood: 1, swell: 1.16, faded: 0 };
  if (phase === TWINS_PHASE.unison)
    return {
      open: 0.6 + wait * 0.4,
      angry: 0.2,
      pupil: 0.82,
      blood: 0.3 + hurt * 0.2,
      swell: 1.04,
      faded: 0,
    };
  return { open: 0.46 + wait * 0.54, angry: 0, pupil: 1.12, blood: 0.05 + hurt * 0.4, swell: 0.98, faded: 0 };
}

function reachOf(battle: TwinsBattle, side: Side) {
  if (battle.status === 'won') return 0;
  if (battle.phase === TWINS_PHASE.rage) return battle.eyes[side].hp ? 0.27 : 0.12;
  return battle.phase === TWINS_PHASE.unison ? 1 : 0;
}

export function calmFace(battle: TwinsBattle, side: Side, ignored = battle.neglect[side]): Face {
  const isOut = !battle.eyes[side].hp;
  return {
    ...moodOf(battle, side, ignored),
    gazeX: 0,
    gazeY: 0.5,
    sink: isOut ? (battle.status === 'won' ? 5 : 1) : 0,
    reach: reachOf(battle, side),
    hp: battle.eyes[side].hp,
  };
}

// куда смотреть: точка холста; null, значит прямо
export function followFaces(
  faces: Faces,
  battle: TwinsBattle,
  targets: Record<Side, Point | null>,
  ignored: Record<Side, number>,
  dt: number,
) {
  for (const side of SIDES) {
    const goal = calmFace(battle, side, ignored[side]),
      target = targets[side];
    if (target && battle.status === 'play') {
      const [x, y] = eyePoint(side);
      goal.gazeX = Math.max(-1, Math.min(1, (target[0] - x) / 95));
      goal.gazeY = Math.max(-0.4, Math.min(1, ((target[1] - y) * inward(side)) / 150 - 0.35));
    }
    const face = faces[side];
    for (const key of Object.keys(goal) as (keyof Face)[]) {
      const ms = key === 'sink' || key === 'reach' || key === 'hp' ? SLOW_MS : FOLLOW_MS;
      face[key] += (goal[key] - face[key]) * (1 - Math.exp(-dt / ms));
    }
  }
}

function blinkOf(motions: Motions, side: Side, isTogether: boolean) {
  const every = BLINK_EVERY[isTogether ? 'up' : side],
    passed = (motions.time + (isTogether || side === 'up' ? 0 : 1900)) % every;
  return passed < BLINK_MS ? pulse(passed / BLINK_MS) : 0;
}

// Вид в этом кадре: выражение и сдвиг глаза вглубь поля, в точках
export function faceNow(
  motions: Motions,
  battle: TwinsBattle,
  side: Side,
  face: Face,
): { look: EyeLook; push: number } {
  const now = (id: string) => progressOf(motions, `${id}-${side}`);
  const look: EyeLook = { ...face, side, time: motions.time, thrash: 0 };
  let push = -face.sink * 15;
  const isRage = battle.phase === TWINS_PHASE.rage && battle.eyes[side].hp > 0;
  if (isRage && !reducedMotion()) look.thrash = 0.55;
  const blink = Math.max(
    blinkOf(motions, side, battle.phase === TWINS_PHASE.unison),
    pulse(progressOf(motions, 'blink') ?? 0),
  );
  look.open *= 1 - blink;

  const unison = progressOf(motions, 'unison');
  if (unison !== null) {
    // сомкнулись, задержались и распахнулись разом
    const shut = easeInOut(portion(unison, 0.1, 0.32)) - easeOut(portion(unison, 0.58, 0.7));
    look.open = mix(mix(look.open, 1, portion(unison, 0.58, 0.7) * (1 - portion(unison, 0.8, 1))), 0, shut);
    look.gazeX *= 1 - pulse(unison);
    push -= 5 * shut;
  }
  const squint = now('squint');
  if (squint !== null) {
    const k = easeOut(portion(squint, 0, 0.4));
    look.open = mix(look.open, 0.3, k);
    look.angry = mix(look.angry, 1, k);
    look.pupil = mix(look.pupil, 0.6, k);
    look.gazeX = mix(look.gazeX, 0, k);
    look.gazeY = mix(look.gazeY, 0.6, k);
    push -= 9 * easeInOut(k); // отходит для разбега
    if (!reducedMotion()) look.gazeX += Math.sin(motions.time * 0.08) * 0.06 * k;
  }
  const pushed = now('pushed');
  if (pushed !== null) {
    look.open = mix(1, look.open, easeInOut(portion(pushed, 0.4, 1)));
    look.angry = mix(0.7, look.angry, pushed);
    look.pupil = mix(0.5, look.pupil, pushed);
    push += mix(-9, 14, easeOut(portion(pushed, 0, 0.25))) * (1 - easeInOut(portion(pushed, 0.35, 1)));
  }
  const pain = now('pain');
  if (pain !== null) {
    const k = 1 - easeIn(pain);
    look.open = mix(look.open, 0.2, k);
    look.angry = Math.max(look.angry, 0.6 * k);
    look.blood = mix(look.blood, 1, k);
    look.pupil = mix(look.pupil, 0.5, k);
    push -= 11 * (1 - easeOut(pain));
    if (!reducedMotion()) look.gazeX += Math.sin(pain * 40) * 0.3 * k;
  }
  const blocked = now('blocked');
  if (blocked !== null) {
    look.open = mix(look.open, 0.4, pulse(blocked));
    look.angry = mix(look.angry, 0.9, pulse(blocked));
  }
  const enraged = now('enraged');
  if (enraged !== null) {
    // сначала смотрит на пустое место, потом наливается кровью и раздувается
    const k = easeInOut(portion(enraged, 0.25, 0.7));
    look.swell = mix(1, face.swell, k) + pulse(portion(enraged, 0.45, 1)) * 0.07;
    look.blood = mix(0.3, 1, k);
    look.pupil = mix(1.5, 0.5, k);
    look.open = mix(0.9, 1, k);
    look.angry = mix(0, look.angry, k);
    look.gazeX *= k;
    if (!reducedMotion()) look.thrash = Math.max(k, look.thrash);
  }
  const closing = now('closing');
  if (closing !== null) {
    const flutter = Math.abs(Math.cos(portion(closing, 0.2, 0.62) * Math.PI * 2.5));
    look.open = closing < 0.2 ? 1 : mix(0.8, 0, portion(closing, 0.2, 0.62)) * flutter;
    look.pupil = mix(0.4, 1.6, portion(closing, 0.1, 0.6));
    look.gazeX = 0;
    look.gazeY = mix(0.6, -0.4, portion(closing, 0.2, 0.6)); // закатывается
    look.blood = mix(1, 0.2, portion(closing, 0.5, 1));
    look.swell = mix(1.06, 0.92, closing);
    look.faded = portion(closing, 0.7, 0.9);
    look.angry = 0;
    push = mix(0, -15, easeInOut(portion(closing, 0.6, 1)));
    if (!reducedMotion()) push += Math.sin(closing * 60) * 3 * (1 - portion(closing, 0, 0.5));
  }
  if (progressOf(motions, `closing-${otherSide(side)}`) !== null && battle.eyes[side].hp) {
    look.open = Math.max(look.open, 0.95); // второй смотрит, как первый закрывается
    look.gazeY = 1;
    look.gazeX = 0;
  }
  const lost = progressOf(motions, 'lost');
  if (lost !== null && battle.eyes[side].hp) {
    look.open = mix(look.open, 1, portion(lost, 0, 0.2));
    look.pupil = mix(1, 2.4, easeInOut(portion(lost, 0.1, 0.6)));
    look.gazeX = 0;
    look.gazeY = 0.3;
  }
  return { look, push: push * inward(side) };
}
