/** предсказание: где окажется каждый блок после объявленных изменений; само поле не меняется */
import type { Point } from '../../types';
import type { ArenaField, Block, MovedBlock } from '../field';
import { settleWaves } from './collapse-waves';

// x, y: последнее место, а у сгоревшего то, где он сгорел
export interface ForecastBlock extends MovedBlock {
  isCleared: boolean; // сгорит вместе с рядом
  landY: number; // куда долетит сразу, пока собранные ряды ещё не сгорели
}

export interface Forecast {
  blocks: ForecastBlock[];
  lines: number; // сколько рядов соберётся после изменений
  waves: number;
  left: ArenaField; // каким станет поле
}

// сами блоки общие с полем: по ним и видно, кто куда попал
export const copyField = (field: ArenaField): ArenaField => ({
  ...field,
  blocks: field.blocks.map(row => [...row]),
  body: new Set(field.body),
  ledges: new Set(field.ledges),
});

const placesOf = (field: ArenaField) => {
  const places = new Map<Block, Point>();
  field.blocks.forEach((row, y) => row.forEach((block, x) => block && places.set(block, [x, y])));
  return places;
};

// Изменения идут по порядку, после каждого поле успокаивается, как в бою.
// Первым можно передать укладку летящей фигуры: собранные ей ряды в lines не входят
export function foresee(
  field: ArenaField,
  changes: ((copy: ArenaField) => void)[],
  lay: (copy: ArenaField) => void = () => {},
): Forecast {
  const copy = copyField(field);
  lay(copy);
  const from = placesOf(copy),
    burned = new Map<Block, Point>();
  let lines = 0,
    waves = 0,
    landed = from;
  const settle = () => {
    let beforeFire: typeof from | null = null;
    const result = settleWaves(copy, full => {
      beforeFire ??= placesOf(copy);
      full.forEach(y => copy.blocks[y].forEach((block, x) => block && burned.set(block, [x, y])));
    });
    landed = beforeFire ?? placesOf(copy);
    return result;
  };
  settle();
  for (const change of changes) {
    change(copy);
    const result = settle();
    lines += result.lines;
    waves += result.waves;
  }
  const to = placesOf(copy);
  return {
    blocks: [...from].map(([block, [fromX, fromY]]) => {
      const [x, y] = to.get(block) ?? burned.get(block)!;
      return { ...block, fromX, fromY, x, y, isCleared: !to.has(block), landY: landed.get(block)?.[1] ?? y };
    }),
    lines,
    waves,
    left: copy,
  };
}
