import { expect, it } from 'vitest';
import { PIECE } from '../src/domain/config/shared/piece-shapes';
import { launch, isPierced } from '../src/domain/arena/flight';
import { addLedges, deckCells, slideLedges, widestPassage } from '../src/domain/arena/mechanics/ledges';
import { countLock, nearestWorks, planWork } from '../src/domain/arena/mechanics/work-plan';
import { pieceField } from './piece-field';

const columns = (cells: number[][]) => cells.map(([x]) => x);

it('новая опора не режет уложенную фигуру, а между разными фигурами проходит', () => {
  const field = pieceField(['.A.B', '.ACC']);
  expect(columns(addLedges(field, deckCells(0, 0, 4)))).toEqual([0, 2, 3]);
});

it('мост уезжает в стену и укорачивается', () => {
  const field = pieceField(['......', '......']);
  const deck = addLedges(field, deckCells(2, 0, 4));
  expect(columns(slideLedges(field, deck, 2))).toEqual([4, 5]);
  expect([...field.ledges]).toEqual([4, 5]);
});

it('проход считается от самого верха и мимо опоры', () => {
  const field = pieceField(['......', '....A.', '......']);
  expect(widestPassage(field, deckCells(0, 2, 2), 2)).toBe(2);
  expect(widestPassage(field, deckCells(0, 0, 2), 0)).toBe(4);
});

it('опора сквозь летящую фигуру замечена, а под ней нет', () => {
  const field = pieceField(Array(6).fill('......'));
  const flyer = launch(field, PIECE.O, 'red', 0, 'down');
  addLedges(field, [[flyer.x, 1]]);
  expect(isPierced(field, flyer)).toBe(false);
  addLedges(field, [[flyer.x, 0]]);
  expect(isPierced(field, flyer)).toBe(true);
});

it('план считает укладки и отдаёт то, чему пора', () => {
  const plan = [planWork('леса', 1), planWork('сдвиг', 2)];
  expect(nearestWorks(plan)).toEqual({ locks: 1, works: ['леса'] });
  expect(nearestWorks(plan, work => work !== 'леса')).toEqual({ locks: 2, works: ['леса', 'сдвиг'] });
  const { due, waiting } = countLock(plan);
  expect(due).toEqual(['леса']);
  expect(waiting).toEqual([{ work: 'сдвиг', locks: 1, notice: 2 }]);
});
