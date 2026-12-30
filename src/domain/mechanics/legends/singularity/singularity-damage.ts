/** Сингулярность: урон по ней. Глаз, грани, оболочка, заряд за них и всё, что срабатывает следом */
import type { Point } from '../../../types';
import { SINGULARITY } from '../../../config/modes/legend-singularity';
import { after, emit, hit } from '../../../arena/battle';
import type { Direction } from '../../../arena/direction';
import { flyerCells } from '../../../arena/flight';
import { burstShell, isShellClosed } from '../../../arena/mechanics/closed-shell';
import { type Core, faceCells, shellCells } from '../../../arena/mechanics/core-body';
import { pullIn } from '../../../arena/mechanics/pull-in';
import { readyFaces } from '../../../arena/mechanics/ready-faces';
import { addMarks } from '../../../arena/mechanics/turn-charge';
import { isSpotHit } from '../../../arena/mechanics/weak-spot';
import type { SingularityBattle } from './singularity-state';

const { damage, ms, charge, eye } = SINGULARITY;

// места, куда блоки не въезжают: там летит фигура
export const busyCells = ({ flyer }: SingularityBattle) => (flyer ? flyerCells(flyer) : []);
export const cellsOf = (blocks: { x: number; y: number }[]) => blocks.map(({ x, y }): Point => [x, y]);

const coreMiddle = ({ x, y, size }: Core): Point => [x + size / 2, y + size / 2];
export function faceMiddle(core: Core, dir: Direction) {
  const cells = faceCells(core, dir);
  return cells[cells.length >> 1];
}

export function giveMarks(battle: SingularityBattle, count: number) {
  const gained = addMarks(battle, count, charge);
  emit(battle, { kind: 'marked', marks: battle.marks, charge: battle.charge, gained });
}

// Блоки встали на новые места filled: глаз, потом оболочка, потом новые готовые грани.
// done, когда срабатывать больше нечему; wave: какая оболочка подряд
export function settle(battle: SingularityBattle, filled: Point[], done: () => void = () => {}, wave = 1) {
  const { field, core } = battle;
  if (battle.eye && isSpotHit(field, battle.eye)) {
    const { cell, dir } = battle.eye;
    Object.assign(battle, { eye: null, eyeRest: eye.restMoves });
    emit(battle, { kind: 'eyeHit', cell, dir });
    hit(battle, damage.eye, 'eye', cell);
    if (battle.status === 'play') after(battle, ms.eyeHit, () => settle(battle, filled, done, wave));
    return;
  }
  if (isShellClosed(field, core)) {
    emit(battle, { kind: 'shellClosed', cells: shellCells(core) });
    after(battle, ms.shellClosed, () => burst(battle, done, wave));
    return;
  }
  announceReady(battle, filled);
  done();
}

// грань стала готовой только что, если в ней есть новый блок
function announceReady(battle: SingularityBattle, filled: Point[]) {
  const fresh = new Set(filled.map(cell => cell.join()));
  for (const dir of readyFaces(battle.field, battle.core)) {
    const cells = faceCells(battle.core, dir);
    if (cells.some(cell => fresh.has(cell.join()))) emit(battle, { kind: 'faceReady', dir, cells });
  }
}

function burst(battle: SingularityBattle, done: () => void, wave: number) {
  const { field, core } = battle;
  emit(battle, { kind: 'shellBurst', blocks: burstShell(field, core), wave });
  hit(battle, damage.shell, 'shell', coreMiddle(core));
  if (battle.status !== 'play') return;
  giveMarks(battle, charge.marks);
  battle.rest = Math.max(battle.rest, SINGULARITY.restMoves);
  after(battle, ms.shellBurst, () => {
    const moves = pullIn(field, core, SINGULARITY.pullAfterShell, busyCells(battle));
    if (!moves.length) {
      settle(battle, [], done, wave + 1);
      return;
    }
    emit(battle, { kind: 'pulled', reason: 'vacuum', moves });
    after(battle, ms.pull, () => settle(battle, cellsOf(moves), done, wave + 1));
  });
}
