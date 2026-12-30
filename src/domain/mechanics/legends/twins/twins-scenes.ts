/** Близнецы: примерные поля, готовые ситуации и приёмы для стенда */
import { TWINS } from '../../../config/modes/legend-twins';
import { COLORS, PIECE } from '../../../config/shared/piece-shapes';
import { plural } from '../../../common/utils';
import { fillField } from '../../../arena/field';
import type { LegendScene, LegendTrick } from '../../../arena/legend';
import { type QueuedPiece, stackQueue } from '../../../arena/piece-queue';
import { shareHealth } from '../../../arena/mechanics/health-parts';
import { type Side, SIDES, halfOf } from '../../../arena/mechanics/split-field';
import { attack, cutMove, wound } from './twins-attacks';
import { TWINS_PHASE, type TwinsBattle, openEyes, survivorOf } from './twins-battle';

// доли здоровья глаза на примерах
const CALM_SHARE = 0.85,
  ALMOST_CLOSED_SHARE = 0.3;
// сколько рядов половины не занимает башня: два у края уже нарисованы, один оставлен у середины
const TOWER_GAP = 3;
const LOOKS: Record<string, string> = { '#': TWINS.flesh };
[...'IOTSZJL'].forEach((sign, t) => (LOOKS[sign] = COLORS[t]));

// Рисунок половины от края к середине: так верхнюю и нижнюю сравнивать проще
function fillHalf({ field }: TwinsBattle, side: Side, rows: string[]) {
  const half = halfOf(field, side),
    empty = Array<string>(half.height - rows.length).fill('.'.repeat(field.width));
  fillField(half, side === 'up' ? [...rows, ...empty] : [...empty, ...[...rows].reverse()], LOOKS);
}

function setQueue(battle: TwinsBattle, order: number[]) {
  stackQueue(battle.queue, order);
  const survivor = survivorOf(battle);
  for (const piece of battle.queue.next)
    Object.assign<QueuedPiece, Partial<QueuedPiece>>(piece, {
      dir: survivor ?? 'down',
      isDirHidden: !survivor,
    });
}

function setHealth(battle: TwinsBattle, up: number, down: number) {
  battle.eyes.up.hp = up;
  battle.eyes.down.hp = down;
  battle.hp = up + down;
}

const share = (part: number) => Math.round((TWINS.hp / 2) * part);

const SHOWCASE: Record<Side, string[]>[] = [
  {
    up: ['ZZ.JJJTTTO', '.ZZLLJ.TOO', 'IIIIL..SS.', '....L.SS..'],
    down: ['LLLIIIISS.', 'L.OOTSS.JJ', '..OOTTZZJ.', '....T..ZZ.'],
  },
  {
    up: ['##.#######', 'OOSSJZZTT.', 'OO.SSJZZTT', 'II.JJ....L'],
    down: ['LLLJIIII.O', 'L..JJJ.SSO', 'ZZ...TSS..', '.ZZ.TTT...'],
  },
  {
    up: [],
    down: ['#####.####', '##.#######', 'IIIIOO.LLL', 'JTTTOOSS.L', 'JJJT.SS...', '.ZZ.......'],
  },
];

export function showTwins(battle: TwinsBattle) {
  cutMove(battle);
  SIDES.forEach(side => fillHalf(battle, side, SHOWCASE[battle.phase][side]));
  battle.isPair = battle.phase === TWINS_PHASE.unison;
  setQueue(battle, [PIECE.T, PIECE.L, PIECE.S, PIECE.O, PIECE.I]);
  battle.neglect = { up: 2, down: battle.phase === TWINS_PHASE.rage ? 1 : 0 };
  if (battle.phase === TWINS_PHASE.choice) setHealth(battle, share(CALM_SHARE), share(CALM_SHARE));
}

export const TWINS_TRICKS: LegendTrick<TwinsBattle>[] = [
  {
    id: 'push',
    name: 'Толчок',
    text: 'Глаз, которому дольше не доставалось фигур, щурится и толкает свою постройку на ряд к середине.',
    run(battle) {
      const [first, second = first] = openEyes(battle);
      attack(battle, battle.neglect[second] > battle.neglect[first] ? second : first);
    },
  },
  {
    id: 'pairs',
    name: 'Моргнуть вместе',
    text: `Глаза моргнут вместе, и начнутся ${plural(TWINS.pairMoves, 'пара', 'пары', 'пар')}. В ярости моргать не с кем.`,
    run(battle) {
      if (survivorOf(battle)) return;
      const half = Math.floor(battle.maxHp * TWINS.unisonHealthShare);
      if (battle.hp > half) {
        shareHealth(battle.eyes, half, SIDES);
        battle.hp = half;
      }
      cutMove(battle);
      battle.circle = 0;
    },
  },
  {
    id: 'close',
    name: 'Закрыть глаз',
    text: 'Первым закроется верхний, и нижний впадёт в ярость. Ещё раз: победа.',
    run(battle) {
      const [side] = openEyes(battle);
      cutMove(battle);
      wound(battle, side, battle.eyes[side].hp);
    },
  },
];

export const TWINS_SCENES: LegendScene<TwinsBattle>[] = [
  {
    id: 'choice',
    name: 'Кому отдать?',
    text: `Обоим не хватает по одной палке, но верхнего обходили уже ${plural(TWINS.ignoredMoves - 1, 'ход', 'хода', 'ходов')}. Поверни палку (X), подведи к колодцу и нажми ↑ или ↓. Отдашь нижнему, и верхний толкнёт постройку.`,
    set(battle) {
      fillHalf(battle, 'up', ['.JJJZZOOSS', '.LJZZTOOSS', '.LLLTTTIII', '.IIIIZZJJJ']);
      fillHalf(battle, 'down', ['OOSSIIIIT.', 'OOZSSLLTT.', 'JZZLLLJJT.', 'JJJLIIIIJ.']);
      battle.neglect.up = TWINS.ignoredMoves - 1;
      setQueue(battle, [PIECE.I, PIECE.O, PIECE.T]);
    },
  },
  {
    id: 'sticks',
    name: 'Палка на двоих',
    phase: TWINS_PHASE.unison,
    text: 'Наверху колодец слева, внизу справа. Поверни (X), уведи обе влево и посади верхнюю стрелкой ↑. Пока нижняя летит, успей увести её вправо. Пробел посадил бы обе сразу.',
    set(battle) {
      fillHalf(battle, 'up', [
        'ZZ.JJJTTTO',
        'IIII.LLLOO',
        '.JJJZZOOSS',
        '.LJZZTOOSS',
        '.LLLTTTIII',
        '.IIIIZZJJJ',
      ]);
      fillHalf(battle, 'down', ['OOSSIIIIT.', 'OOZSSLLTT.', 'JZZLLLJJT.', 'JJJLIIIIJ.']);
      setQueue(battle, [PIECE.I, PIECE.T, PIECE.O]);
    },
  },
  {
    id: 'wall',
    name: 'Пара у стены',
    phase: TWINS_PHASE.unison,
    text: 'Веди пару вправо: верхней мешает башня, и нижняя тоже стоит. Посади верхнюю стрелкой ↑, тогда нижняя освободится и закроет два ряда справа.',
    set(battle) {
      const tower = '.......#JJ';
      fillHalf(battle, 'up', [
        'SSZZ..LLOO',
        '.......TOO',
        ...Array<string>(TWINS.field.height / 2 - TOWER_GAP).fill(tower),
      ]);
      fillHalf(battle, 'down', ['OOJJJTTT..', 'OOLLJZZT..']);
      setQueue(battle, [PIECE.O, PIECE.L, PIECE.I]);
    },
  },
  {
    id: 'last',
    name: 'Последний глаз',
    phase: TWINS_PHASE.rage,
    text: 'Верхний закрыт, все фигуры летят вниз. После этого хода глаз толкнёт постройку, если его не ранить. Поверни палку (X) и закрой колодец справа: счёт собьётся.',
    set(battle) {
      fillHalf(battle, 'down', ['######.###', 'OOSSIIIIT.', 'OOZSSLLTT.', 'JZZLLLJJT.', 'JJJLIIIIJ.']);
      battle.neglect.down = TWINS.rageMoves - 1;
      setQueue(battle, [PIECE.I, PIECE.J, PIECE.T]);
    },
  },
  {
    id: 'closing',
    name: 'Закрыть первый',
    text: 'Верхнему глазу остался один удар. Поверни палку (X), подведи к левой стене и отправь вверх: он закроется, а нижний разозлится.',
    set(battle) {
      fillHalf(battle, 'up', ['.JJJZZOOSS', '.LJZZTOOSS', '.LLLTTTIII', '.IIIIZZJJJ']);
      fillHalf(battle, 'down', ['OOSS.IIIIT', 'OOZSSLL.TT']);
      setHealth(battle, share(ALMOST_CLOSED_SHARE), share(CALM_SHARE));
      setQueue(battle, [PIECE.I, PIECE.L, PIECE.S]);
    },
  },
];
