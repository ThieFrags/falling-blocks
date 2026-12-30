/** сдвиг секции: полоса рядов уезжает вбок вместе с блоками, крайний столбец переходит на другой край */
import type { Point } from '../../types';
import { type ArenaField, NO_PIECE, blockAt, cellAt, cellIndex, copyField } from '../field';
import { type Fragment, fragmentsOf } from './collapse';
import { foresee } from './collapse-forecast';

export interface Section {
  top: number; // верхний ряд полосы
  rows: number;
  dx: number; // на сколько клеток, минус влево
}

export const isInSection = ({ top, rows }: Section, y: number) => y >= top && y < top + rows;

const wrap = (x: number, width: number) => ((x % width) + width) % width;

export function shiftSection(field: ArenaField, { top, rows, dx }: Section) {
  for (let y = top; y < top + rows; y++) {
    const row = field.blocks[y];
    field.blocks[y] = row.map((_, x) => row[wrap(x - dx, row.length)]);
  }
}

// Полосу с телом босса или с опорой внутри не сдвинуть; опора по самой границе не мешает
export function canShiftSection(field: ArenaField, section: Section) {
  const last = section.top + section.rows - 1;
  return (
    section.top >= 0 &&
    last < field.height &&
    ![...field.body].some(index => isInSection(section, cellAt(field, index)[1])) &&
    ![...field.ledges].some(index => {
      const y = cellAt(field, index)[1];
      return isInSection(section, y) && y < last;
    })
  );
}

// Где граница полосы разрежет фигуру: клетки, под которыми пройдёт разрез.
// Зацеп, который после сдвига держится за соседнюю клетку, разрезом не считается
export function sectionCuts(field: ArenaField, section: Section): Point[] {
  const { top, rows, dx } = section,
    after = copyField(field);
  shiftSection(after, section);
  const owner = new Map<number, Fragment>();
  for (const fragment of fragmentsOf(after))
    for (const [x, y] of fragment) owner.set(cellIndex(field, x, y), fragment);
  const placeAfter = (x: number, y: number) =>
    cellIndex(field, isInSection(section, y) ? wrap(x + dx, field.width) : x, y);
  return [top - 1, top + rows - 1].flatMap(y =>
    Array.from({ length: field.width }, (_, x): Point => [x, y]).filter(([x]) => {
      const above = blockAt(field, x, y),
        below = blockAt(field, x, y + 1);
      if (!above || !below || above.piece === NO_PIECE || above.piece !== below.piece) return false;
      return owner.get(placeAfter(x, y)) !== owner.get(placeAfter(x, y + 1));
    }),
  );
}

// закрытые дыры: пустые клетки, над которыми в столбце есть блок
function countBuried(field: ArenaField) {
  let buried = 0;
  for (let x = 0; x < field.width; x++) {
    let isCovered = false;
    for (let y = 0; y < field.height; y++) {
      if (blockAt(field, x, y)) isCovered = true;
      else if (isCovered) buried++;
    }
  }
  return buried;
}

export interface ShiftEffect {
  buried: number; // на сколько больше станет закрытых дыр; минус: дыры откроются
  fell: number; // сколько блоков провалится
  lines: number;
}

// Что сдвиг изменит на поле, когда всё уляжется
export function shiftEffect(field: ArenaField, section: Section): ShiftEffect {
  const { blocks, lines, left } = foresee(field, [copy => shiftSection(copy, section)]);
  return {
    buried: countBuried(left) - countBuried(field),
    fell: blocks.filter(block => block.y !== block.fromY).length,
    lines,
  };
}

// Сдвиг со смыслом: меняет дыры или что-то роняет, но закрывает не больше mostBuried новых дыр.
// Если таких нет, остаются самые безобидные
export function meaningfulSections(field: ArenaField, sections: Section[], mostBuried: number) {
  const rated = sections.map(section => ({ section, ...shiftEffect(field, section) })),
    good = rated.filter(
      ({ buried, fell, lines }) => buried <= mostBuried && (buried !== 0 || fell > 0 || lines > 0),
    ),
    least = Math.min(...rated.map(({ buried }) => buried));
  return (good.length ? good : rated.filter(({ buried }) => buried === least)).map(({ section }) => section);
}
