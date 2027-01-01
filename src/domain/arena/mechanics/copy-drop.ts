/** копия записанного хода: входит в тот же столбец тем же поворотом и падает на нынешнюю поверхность */
import type { Point } from '../../types';
import { type AnyBattle, after, emit } from '../battle';
import { vectorOf } from '../direction';
import { type ArenaField, isInside } from '../field';
import { type Flyer, advance, canAdvance, flyerCells, landingOf, place } from '../flight';
import { clearRows } from './clear-rows';
import type { MoveRecord } from './move-record';

export interface CopyAim {
  from: Flyer; // отсюда падает: у края входа, целиком на поле, если там свободно
  to: Flyer; // здесь ляжет
  isCramped: boolean; // часть клеток осталась за краем: копии нет места
}

export type CopyEvent =
  // hardenMs копия твердеет, потом fallMs летит
  | { kind: 'copyFell'; record: MoveRecord; aim: CopyAim; hardenMs: number; fallMs: number }
  | { kind: 'copyLanded'; cells: Point[]; look: string }
  | { kind: 'copyBroke'; aim: CopyAim }; // места не было: копия рассыпалась, поле не изменилось

export interface CopyDropOptions {
  look: string; // чем рисовать блоки копии на поле
  hardenMs: number;
  fallMs: number;
  breakMs: number; // столько рассыпается та, которой нет места
  damage?: (lines: number, wave: number) => number; // урон за ряды, собранные копией
  done?: () => void;
}

const isOutside = (field: ArenaField, flyer: Flyer) =>
  flyerCells(flyer).some(([x, y]) => !isInside(field, x, y));

// только расчёт: поле не меняется
export function aimCopy(field: ArenaField, record: MoveRecord, look = record.look, id = 0): CopyAim {
  const { t, turns, dir, x, y } = record,
    m = record.m.map(row => row.map(Number).map(v => Math.min(v, 1))), // радугу прошлое не повторяет
    [dx, dy] = vectorOf(dir);
  const from: Flyer = { id, t, m, turns, dir, look, x, y };
  // сначала целиком за краем входа: так копия не окажется под навесом, куда фигуру задвинули сбоку
  while (flyerCells(from).some(([cx, cy]) => isInside(field, cx, cy))) {
    from.x -= dx;
    from.y -= dy;
  }
  while (isOutside(field, from) && canAdvance(field, from)) advance(field, from);
  const to = landingOf(field, from);
  return { from, to, isCramped: isOutside(field, to) };
}

// Уронить копию и собрать её ряды. Очередь и Hold не трогает, в запись ходов не попадает
export function dropCopy(
  battle: AnyBattle,
  record: MoveRecord,
  { look, hardenMs, fallMs, breakMs, damage, done = () => {} }: CopyDropOptions,
) {
  const aim = aimCopy(battle.field, record, look, battle.queue.made++);
  emit<CopyEvent>(battle, { kind: 'copyFell', record, aim, hardenMs, fallMs });
  after(battle, hardenMs + fallMs, () => {
    if (aim.isCramped) {
      emit<CopyEvent>(battle, { kind: 'copyBroke', aim });
      after(battle, breakMs, done);
      return;
    }
    const { placed } = place(battle.field, aim.to);
    emit<CopyEvent>(battle, { kind: 'copyLanded', cells: placed, look });
    clearRows(battle, { dir: aim.to.dir, damage, done });
  });
}
