/** выталкивание: вся постройка сдвигается на ряд от своего края, у края вырастает новый ряд с дыркой; и обратно */
import { type ArenaField, type MovedBlock, NO_PIECE } from '../field';
import { clearLines } from '../lines';

// Поле или его половина целиком; edge: край, к которому прижата постройка. Тело босса внутри не учитывает.
// Дырка нужна, чтобы новый ряд можно было закрыть. Возвращает переехавшее вместе с новым рядом: он приходит
// из-за края. null: сдвигать некуда, поле осталось прежним
export function pushStack(
  field: ArenaField,
  edge: 'up' | 'down',
  look: string,
  hole: number,
): MovedBlock[] | null {
  const { blocks, height } = field,
    [first, last, step] = edge === 'up' ? [0, height - 1, 1] : [height - 1, 0, -1],
    moved: MovedBlock[] = [];
  if (blocks[last].some(Boolean)) return null;
  // клетки, а не ряды целиком: половина поля делит их с целым полем
  for (let y = last; ; y -= step) {
    for (let x = 0; x < field.width; x++) {
      const fresh = x === hole ? null : { look, piece: NO_PIECE },
        block = y === first ? fresh : blocks[y - step][x];
      blocks[y][x] = block;
      if (block) moved.push({ ...block, x, y, fromX: x, fromY: y - step });
    }
    if (y === first) return moved;
  }
}

// Обратное движение: столько рядов уходит за край, остальное садится на их место. Возвращает ушедшее
export const shedRows = (field: ArenaField, edge: 'up' | 'down', count: number) =>
  clearLines(
    field,
    Array.from({ length: count }, (_, i) => (edge === 'up' ? i : field.height - 1 - i)),
    edge,
  );

// Столбец единственной дырки в ряду у края: следующую можно поставить под неё, и получится колодец.
// null: дырок несколько или нет ни одной
export function edgeHole(field: ArenaField, edge: 'up' | 'down') {
  const row = field.blocks[edge === 'up' ? 0 : field.height - 1],
    holes = [...row.keys()].filter(x => !row[x]);
  return holes.length === 1 ? holes[0] : null;
}

// Самые низкие столбцы постройки: дырка под ними остаётся открытой, а не прячется под блоками
export function lowestColumns(field: ArenaField, edge: 'up' | 'down') {
  const rows = edge === 'up' ? field.blocks : [...field.blocks].reverse(),
    tall = rows[0].map((_, x) => rows.reduce((top, row, y) => (row[x] ? y + 1 : top), 0)),
    low = Math.min(...tall);
  return [...tall.keys()].filter(x => tall[x] === low);
}
