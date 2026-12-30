/** Архитектор: сколько длятся его анимации и какой приём идёт сейчас */
import type { Point } from '../../../../domain/types';
import type { Work } from '../../../../domain/mechanics/legends/architect/architect-works';
import { type Motions, motionsOf } from '../motion';

export const DRAFT_MS = 900,
  THUD_MS = 260,
  BURN_MS = 380,
  CHUNK_MS = 460,
  HURT_MS = 480,
  ANGRY_MS = 1300,
  DAMAGE_MS = 950,
  WAVE_MS = 1000,
  XRAY_MS = 420,
  WON_MS = 3200,
  LOST_MS = 2400,
  PLANK_MS = 700;

export const GOLD = ['#ffd23f', '#fff0a8', '#ff9a3c'];
export const HEAD: Point = [444, 200]; // куда летят обломки

export interface Worked {
  work: Work;
  deck: Point[]; // какой опора стала; на замахе пусто
}
// обломки ряда, летящие в босса
export interface Chunk {
  from: Point;
  points: number;
  source: string;
  isLanded?: boolean;
}

// 'windup' замах, 'act' сам приём; ход каждого от 0 до 1 в k
export function activeWork(motions: Motions) {
  const motion = motionsOf<Worked>(motions, 'act')[0] ?? motionsOf<Worked>(motions, 'windup')[0];
  return motion
    ? { ...motion.data, isActing: motion.id === 'act', t: motion.t, k: motion.t / motion.ms }
    : null;
}
export type ActiveWork = NonNullable<ReturnType<typeof activeWork>>;
