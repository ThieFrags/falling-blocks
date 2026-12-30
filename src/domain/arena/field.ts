/** поле любого размера: блоки, тело босса и опоры между клетками */
import type { Point } from '../types';

// piece: номер фигуры, частью которой блок лёг; у мусора NO_PIECE
export interface Block {
  look: string; // чем рисовать, как Cell в игре: цвет фигуры, 'junk', 'stone'…
  piece: number;
}
export const NO_PIECE = -1;

// блок вместе с местом: чтобы картинка могла показать и то, чего на поле уже нет
export interface PlacedBlock extends Block {
  x: number;
  y: number;
}

// блок переехал: x и y куда, fromX и fromY откуда
export interface MovedBlock extends PlacedBlock {
  fromX: number;
  fromY: number;
}

export interface ArenaField {
  width: number;
  height: number;
  blocks: (Block | null)[][]; // ряды сверху вниз
  body: Set<number>; // клетки, занятые боссом, см. cellIndex: в них нельзя войти, и очистка их не трогает
  ledges: Set<number>; // под этими клетками тонкая опора: сверху вниз не пройти, а место она не занимает
}

export const createField = (width: number, height: number): ArenaField => ({
  width,
  height,
  blocks: Array.from({ length: height }, () => Array<Block | null>(width).fill(null)),
  body: new Set(),
  ledges: new Set(),
});

// для предсказаний: сами блоки общие, поэтому на копии их можно только двигать и убирать
export const copyField = (field: ArenaField): ArenaField => ({
  ...field,
  blocks: field.blocks.map(row => [...row]),
  body: new Set(field.body),
  ledges: new Set(field.ledges),
});

export const cellIndex = (field: ArenaField, x: number, y: number) => y * field.width + x;
export const cellAt = (field: ArenaField, index: number): Point => [
  index % field.width,
  Math.floor(index / field.width),
];

export const isInside = (field: ArenaField, x: number, y: number) =>
  x >= 0 && x < field.width && y >= 0 && y < field.height;

export const blockAt = (field: ArenaField, x: number, y: number) => field.blocks[y]?.[x] ?? null;
export const isBody = (field: ArenaField, x: number, y: number) =>
  isInside(field, x, y) && field.body.has(cellIndex(field, x, y));

// ни блока, ни босса; за краем поля свободного места нет
export const isFree = (field: ArenaField, x: number, y: number) =>
  isInside(field, x, y) && !blockAt(field, x, y) && !isBody(field, x, y);

export const putBlock = (field: ArenaField, [x, y]: Point, look: string, piece = NO_PIECE) => {
  field.blocks[y][x] = { look, piece };
};

export const blocksWhere = (
  field: ArenaField,
  test: (block: Block, x: number, y: number) => unknown,
): PlacedBlock[] =>
  field.blocks.flatMap((row, y) =>
    row.flatMap((block, x) => (block && test(block, x, y) ? [{ x, y, ...block }] : [])),
  );

// убрать блоки, ничего не сдвигая; возвращает то, что стояло
export function takeBlocks(field: ArenaField, cells: Point[]): PlacedBlock[] {
  const taken: PlacedBlock[] = [];
  for (const [x, y] of cells) {
    const block = blockAt(field, x, y);
    if (!block) continue;
    taken.push({ x, y, ...block });
    field.blocks[y][x] = null;
  }
  return taken;
}

export const setBody = (field: ArenaField, cells: Point[]) => {
  field.body = new Set(cells.map(([x, y]) => cellIndex(field, x, y)));
};

export const rectCells = (x: number, y: number, width: number, height: number): Point[] =>
  Array.from({ length: width * height }, (_, i) => [x + (i % width), y + Math.floor(i / width)]);

// Поле по рисунку для готовых ситуаций и тестов. '.' пусто, остальные знаки через таблицу looks.
// Рисунок прижат к низу; одинаковые соседние знаки номером фигуры не связаны
export function fillField(field: ArenaField, rows: string[], looks: Record<string, string>) {
  const top = field.height - rows.length;
  rows.forEach((row, j) =>
    [...row].forEach((sign, x) => {
      field.blocks[top + j][x] = looks[sign] ? { look: looks[sign], piece: NO_PIECE } : null;
    }),
  );
}
