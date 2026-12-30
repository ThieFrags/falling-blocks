import { expect, it } from 'vitest';
import { createField, fillField, putBlock } from '../src/domain/arena/field';
import { standBody } from '../src/domain/arena/mechanics/body-in-field';
import { breakOut } from '../src/domain/arena/mechanics/break-out';
import { drawnField } from './arena-helpers';

const LOOKS = { '#': 'junk' };
const makeBody = () => ({ x: 2, y: 3, width: 3, height: 3, growths: [] });

it('разбивает ближайшие блоки напротив указанных боков, а угловые и нижние не трогает', () => {
  const field = createField(7, 7),
    body = makeBody();
  fillField(field, ['...#...', '#.###.#', '#.#.#.#', '##...#.', '##...##', '.......', '#######'], LOOKS);
  standBody(field, body);
  const broken = breakOut(field, body, { sides: ['up', 'left', 'right'], perSide: 3 });
  expect(broken).toHaveLength(9);
  expect(drawnField(field)).toEqual([
    '...#...',
    '#.#.#.#',
    '#.....#',
    '#.BBB..',
    '..BBB..',
    '..BBB..',
    '#######',
  ]);
});

it('блоков нет: ничего не случилось', () => {
  const field = createField(7, 7),
    body = makeBody();
  standBody(field, body);
  putBlock(field, [0, 0], 'junk');
  expect(breakOut(field, body, { sides: ['up', 'left'], perSide: 3 })).toEqual([]);
});
