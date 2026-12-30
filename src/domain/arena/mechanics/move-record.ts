/** запись ходов: какой фигурой, каким поворотом, куда и каким путём сходил игрок */
import type { Matrix } from '../../types';
import { isSideways } from '../direction';
import type { Flyer } from '../flight';

// Точка пути: сдвиг или поворот. Между точками фигура просто летит вперёд
export interface PathStep {
  ms: number; // от начала хода
  m: Matrix;
  x: number;
  y: number;
}

// Уложенная фигура. Место записано вместе с путём, чтобы ход можно было показать ещё раз
export interface MoveRecord extends Pick<Flyer, 't' | 'm' | 'turns' | 'dir' | 'look' | 'x' | 'y'> {
  path: PathStep[];
}

// ход, который ещё идёт
export interface MoveTrack {
  ms: number;
  path: PathStep[];
}

// последние size ходов, старшие впереди
export interface MoveTape {
  size: number;
  records: MoveRecord[];
}

// Пауза между движениями при повторе. Без нижней границы быстрых сдвигов не увидеть,
// без верхней призрак стоял бы столько же, сколько думал игрок
export interface PauseLimits {
  minMs: number;
  maxMs: number;
}

const stepOf = ({ m, x, y }: Flyer, ms: number): PathStep => ({ ms, m, x, y });

// Начинать на каждый вход фигуры, в том числе после Hold: путь первой фигуры в запись не попадёт
export const startTrack = (flyer: Flyer): MoveTrack => ({ ms: 0, path: [stepOf(flyer, 0)] });

// Звать каждый кадр и перед каждым действием игрока: за кадр их бывает несколько
export function watchMove(track: MoveTrack, flyer: Flyer, dt: number) {
  track.ms += dt;
  const last = track.path.at(-1)!,
    isShifted = isSideways(flyer.dir) ? last.y !== flyer.y : last.x !== flyer.x;
  if (isShifted || last.m !== flyer.m) track.path.push(stepOf(flyer, track.ms));
}

function squeezePauses(path: PathStep[], { minMs, maxMs }: PauseLimits): PathStep[] {
  let ms = 0;
  return path.map((step, i) => {
    if (i) ms += Math.min(maxMs, Math.max(minMs, step.ms - path[i - 1].ms));
    return { ...step, ms };
  });
}

// flyer: фигура там, где она легла
export function finishMove(track: MoveTrack | null, flyer: Flyer, limits: PauseLimits): MoveRecord {
  const { t, m, turns, dir, look, x, y } = flyer,
    whole = track ?? startTrack(flyer);
  watchMove(whole, flyer, 0);
  const path = squeezePauses([...whole.path, stepOf(flyer, whole.ms)], limits);
  return { t, m, turns, dir, look, x, y, path };
}

export const moveMs = (record: MoveRecord) => record.path.at(-1)!.ms;

// Где фигура была через ms после начала хода. Вперёд летит плавно, поперёк прыгает, как в игре
export function poseAt(record: MoveRecord, ms: number): Omit<PathStep, 'ms'> {
  const { path, dir } = record,
    next = path.findIndex(step => step.ms > ms);
  if (next < 0) return path.at(-1)!;
  const from = path[Math.max(0, next - 1)],
    to = path[next],
    k = to.ms > from.ms ? Math.max(0, ms - from.ms) / (to.ms - from.ms) : 1;
  return isSideways(dir)
    ? { m: from.m, x: from.x + (to.x - from.x) * k, y: from.y }
    : { m: from.m, x: from.x, y: from.y + (to.y - from.y) * k };
}

export const createTape = (size: number): MoveTape => ({ size, records: [] });
export const isTapeFull = (tape: MoveTape) => tape.records.length >= tape.size;
export const wipeTape = (tape: MoveTape) => void (tape.records = []);

// возвращает место на ленте
export function writeMove(tape: MoveTape, record: MoveRecord) {
  tape.records = [...tape.records, record].slice(-tape.size);
  return tape.records.length - 1;
}
