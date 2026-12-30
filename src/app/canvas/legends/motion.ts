/** анимации боя: что сейчас идёт и насколько продвинулось */
// Время приходит снаружи: стенд замедляет его и ставит на паузу. performance.now() здесь не нужен
export interface Motion<D = unknown> {
  id: string;
  ms: number;
  t: number;
  data: D;
}

export interface Motions {
  time: number; // мс с начала сцены, для дыхания, покачиваний и морганий
  list: Motion[];
}

export const createMotions = (): Motions => ({ time: 0, list: [] });

// та же анимация начинается заново, а не идёт второй раз поверх
export function startMotion<D>(motions: Motions, id: string, ms: number, data?: D) {
  stopMotion(motions, id);
  motions.list.push({ id, ms, t: 0, data });
}

// несколько одинаковых сразу: взрывы, осколки, цифры урона
export const addMotion = <D>(motions: Motions, id: string, ms: number, data?: D) =>
  void motions.list.push({ id, ms, t: 0, data });

export const stopMotion = (motions: Motions, id: string) => {
  motions.list = motions.list.filter(motion => motion.id !== id);
};

export function tickMotions(motions: Motions, dt: number) {
  motions.time += dt;
  for (const motion of motions.list) motion.t += dt;
  motions.list = motions.list.filter(motion => motion.t < motion.ms);
}

// доля от 0 до 1; null, если такая анимация не идёт
export function progressOf(motions: Motions, id: string) {
  const motion = motions.list.find(m => m.id === id);
  return motion ? motion.t / motion.ms : null;
}
export const motionsOf = <D>(motions: Motions, id: string) =>
  motions.list.filter(motion => motion.id === id) as Motion<D>[];

// ---------- ход анимации: k от 0 до 1 ----------
export const easeIn = (k: number) => k * k * k;
export const easeOut = (k: number) => 1 - (1 - k) ** 3;
export const easeInOut = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - (2 - 2 * k) ** 3 / 2);
export const mix = (a: number, b: number, k: number) => a + (b - a) * k;
// 0 → 1 → 0
export const pulse = (k: number) => Math.sin(k * Math.PI);
// часть отрезка: 0 до from, 1 после to
export const portion = (k: number, from: number, to: number) =>
  Math.min(1, Math.max(0, (k - from) / (to - from)));
