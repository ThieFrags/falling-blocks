/** Сингулярность: поле для вкладки «Облик», своё на каждую стадию */
/* eslint-disable no-magic-numbers -- места на рисунках поля, а не баланс */
import type { Point } from '../../../types';
import { COLORS, PIECE } from '../../../config/shared/piece-shapes';
import type { Direction } from '../../../arena/direction';
import { fillField } from '../../../arena/field';
import { advance, launch, shift } from '../../../arena/flight';
import { stackQueue } from '../../../arena/piece-queue';
import type { SingularityBattle, Threat } from './singularity-state';

const { I, O, T, S, Z, J, L } = PIECE;
const LOOKS = Object.fromEntries([...'IOTSZJL'].map((sign, t) => [sign, COLORS[t]]));

interface Look {
  rows: string[]; // B: тело, оно уже стоит
  flyer: { t: number; dir: Direction; steps: number; aside: number };
  next: [number, Direction][];
  eye?: { cell: Point; dir: Direction };
  threat?: Threat;
  marks: number;
  charge: number;
}

const LOOK_BY_STAGE: Look[] = [
  {
    // первая готовая грань слева, глаз открыт сверху
    rows: [
      '....................',
      '....................',
      '....................',
      '....................',
      '....................',
      '........OO..........',
      '.......IOOI.........',
      '.....TLBBBBBB.......',
      '....TTLBBBBBB.......',
      '.....TLBBBBBB.......',
      '......SBBBBBB.......',
      '......SBBBBBBJ......',
      '......SBBBBBBJ......',
      '.........ZZJJJ......',
      '..........ZZ........',
      '....................',
      '....................',
      '....................',
      '....................',
      '....................',
    ],
    flyer: { t: T, dir: 'down', steps: 2, aside: 2 },
    next: [
      [L, 'left'],
      [I, 'up'],
      [O, 'right'],
    ],
    eye: { cell: [12, 6], dir: 'down' },
    marks: 1,
    charge: 0,
  },
  {
    // куб набирает воздух: постройка рыхлая, есть что втягивать
    rows: [
      '....................',
      '....................',
      '....................',
      '..........T.........',
      '.........TTT........',
      '....................',
      '......LSS..OO.......',
      '......LBBBBBB.......',
      '...J.LLBBBBBBI......',
      '...JJJ.BBBBBBI......',
      '.......BBBBBBI.ZZ...',
      '.....OOBBBBBBI..ZZ..',
      '.....OOBBBBBB.......',
      '.......IIIISS.......',
      '........TSS.........',
      '.......TTT..........',
      '....................',
      '....................',
      '....................',
      '....................',
    ],
    flyer: { t: J, dir: 'left', steps: 2, aside: -3 },
    next: [
      [Z, 'up'],
      [O, 'right'],
      [S, 'down'],
    ],
    threat: { kind: 'inhale', left: 1 },
    marks: 2,
    charge: 0,
  },
  {
    // пасть раскрыта сверху, где почти готовая грань; снизу готовая
    rows: [
      '....................',
      '....................',
      '....................',
      '....................',
      '........SS..........',
      '.......SSJ..ZZ......',
      '......TJJJIIIZ......',
      '.....TTBBBBBB.......',
      '......TBBBBBBL......',
      '.......BBBBBBL......',
      '....I..BBBBBBLL.....',
      '....I.OBBBBBB.......',
      '....I.OBBBBBB.......',
      '....I..LLLSSOO......',
      '.......L.SS.OO......',
      '........TTT.........',
      '.........T..........',
      '....................',
      '....................',
      '....................',
    ],
    flyer: { t: I, dir: 'right', steps: 2, aside: 3 },
    next: [
      [T, 'left'],
      [S, 'down'],
      [L, 'up'],
    ],
    eye: { cell: [13, 11], dir: 'left' },
    threat: { kind: 'gulp', left: 1, dir: 'down' },
    marks: 0,
    charge: 1,
  },
  {
    // поворот объявлен: постройка заметно кривая, видно, куда всё уедет
    rows: [
      '....................',
      '.........II.........',
      '.........OO.........',
      '.........OO.........',
      '........TTT.........',
      '.........TLLL.......',
      '......ZZSSL.JJ......',
      '.......BBBBBBJ......',
      '.......BBBBBBJ......',
      '......IBBBBBB.......',
      '.....SIBBBBBBZ......',
      '.....SIBBBBBBZZ.....',
      '......IBBBBBBTZ.....',
      '........OOLLLT......',
      '........OOL.........',
      '....................',
      '....................',
      '....................',
      '....................',
      '....................',
    ],
    flyer: { t: S, dir: 'up', steps: 2, aside: -1 },
    next: [
      [I, 'right'],
      [J, 'left'],
      [O, 'left'],
    ],
    eye: { cell: [6, 8], dir: 'right' },
    threat: { kind: 'spin', left: 2, quarter: 1 },
    marks: 2,
    charge: 0,
  },
  {
    // куб вырос: контур почти замкнут, до края шесть клеток
    rows: [
      '....................',
      '....................',
      '....................',
      '........OO..........',
      '........OO..SS......',
      '.....LLLJJJSSZI.....',
      '.....LBBBBBBBBI.....',
      '......BBBBBBBBI.....',
      '......BBBBBBBBI.....',
      '.....TBBBBBBBBO.....',
      '....TTBBBBBBBBO.....',
      '.....TBBBBBBBB......',
      '.....SBBBBBBBBJ.....',
      '.....SBBBBBBBBJJ....',
      '......IIIIZZ........',
      '........TTTZZ.......',
      '.........T..........',
      '....................',
      '....................',
      '....................',
    ],
    flyer: { t: L, dir: 'down', steps: 1, aside: 3 },
    next: [
      [O, 'up'],
      [T, 'right'],
      [I, 'left'],
    ],
    eye: { cell: [14, 11], dir: 'left' },
    marks: 0,
    charge: 1,
  },
];

export function showcase(battle: SingularityBattle) {
  const { rows, flyer, next, eye, threat, marks, charge } = LOOK_BY_STAGE[battle.phase],
    { field } = battle;
  fillField(field, rows, LOOKS);
  stackQueue(
    battle.queue,
    next.map(([t]) => t),
  );
  next.forEach(([, dir], i) => (battle.queue.next[i].dir = dir));
  const piece = launch(field, flyer.t, COLORS[flyer.t], battle.queue.made++, flyer.dir);
  for (let i = 0; i < flyer.steps; i++) advance(field, piece);
  for (let i = 0; i < Math.abs(flyer.aside); i++) shift(field, piece, Math.sign(flyer.aside));
  Object.assign(battle, {
    flyer: piece,
    stage: 'flight',
    eye: eye ? { ...eye, left: 2 } : null,
    marks,
    charge,
  });
  battle.threat = threat ? { ...threat } : null;
}
