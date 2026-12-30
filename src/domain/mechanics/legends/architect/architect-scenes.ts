/** Архитектор на стенде: готовые ситуации, приёмы кнопкой и поле для вкладки «Облик» */
import { DECK, WORK_LOCKS } from '../../../config/modes/legend-architect';
import { COLORS, PIECE } from '../../../config/shared/piece-shapes';
import { fillField } from '../../../arena/field';
import { launch } from '../../../arena/flight';
import type { LegendScene, LegendTrick } from '../../../arena/legend';
import { addLedges, deckCells, removeLedges } from '../../../arena/mechanics/ledges';
import { planWork } from '../../../arena/mechanics/work-plan';
import { stackQueue } from '../../../arena/piece-queue';
import {
  type ArchitectBattle,
  type Work,
  announce,
  performWorks,
  pickBridge,
  pickDemolish,
  pickScaffold,
  pickSection,
} from './architect-works';

// Рисунок поля: буква это фигура своего цвета, у каждой буквы свой номер. Маленькая буква того же цвета
// нужна, когда рядом лежат две одинаковые фигуры. '#' мусор
const LOOKS = Object.fromEntries([
  ['#', 'junk'],
  ...Object.entries(PIECE).flatMap(([name, t]) => [
    [name, COLORS[t]],
    [name.toLowerCase(), COLORS[t]],
  ]),
]) as Record<string, string>;

interface Site {
  rows: string[];
  deck?: { x: number; row: number; width: number };
  plan: (deck: Work & { kind: 'demolish' }) => Work; // получает снос этой опоры, чтобы взять её клетки
  locks: number;
  pieces?: number[]; // первые в очереди
}

function build(battle: ArchitectBattle, { rows, deck, plan, locks, pieces = [] }: Site) {
  const { field, queue } = battle;
  fillField(field, rows, LOOKS);
  const numbers = new Map<string, number>();
  rows.forEach((row, j) =>
    [...row].forEach((sign, x) => {
      const block = field.blocks[field.height - rows.length + j][x];
      if (!block || sign === '#') return;
      if (!numbers.has(sign)) numbers.set(sign, queue.made++);
      block.piece = numbers.get(sign)!;
    }),
  );
  field.ledges.clear();
  battle.deck = deck ? addLedges(field, deckCells(deck.x, deck.row, deck.width)) : [];
  announce(battle, [planWork(plan({ kind: 'demolish', cells: battle.deck }), locks)]);
  stackQueue(queue, pieces);
}

/* eslint-disable no-magic-numbers -- координаты на рисунках ниже, на баланс не влияют */

const HALF_ON_BRIDGE: Site = {
  rows: [
    'OO..L.....',
    'OOLLL.....',
    '..........',
    '..........',
    '......T...',
    '.....TTT..',
    '..#SSZZJJJ',
    '..SS##ZZ#J',
  ],
  deck: { x: 0, row: 13, width: DECK.widthCells },
  plan: ({ cells }) => ({ kind: 'bridge', cells, dx: DECK.slideCells }),
  locks: WORK_LOCKS[0].bridge,
};

const SPLIT_BY_SECTION: Site = {
  rows: ['........L.', '........L.', 'TTTS.ZZ#LL', '#TSS.#ZZOO', '##S#.###OO'],
  plan: () => ({ kind: 'shift', section: { top: 17, rows: 3, dx: 1 } }),
  locks: 1,
  pieces: [PIECE.I],
};

export function buildShowcase(battle: ArchitectBattle) {
  if (battle.phase === 0) build(battle, { ...HALF_ON_BRIDGE, pieces: [PIECE.S] });
  else
    build(battle, {
      ...SPLIT_BY_SECTION,
      rows: ['.OO.......', '.OO.......', '.....I....', '.....I....', '.....I..L.', '.....I..L.'].concat(
        SPLIT_BY_SECTION.rows.slice(2),
      ),
      deck: { x: 0, row: 12, width: DECK.widthCells },
      locks: WORK_LOCKS[1].shift,
      pieces: [PIECE.J],
    });
}

export const architectScenes: LegendScene<ArchitectBattle>[] = [
  {
    id: 'two-moves',
    name: 'Два хода',
    text:
      'Внизу две дыры: одна под мостом, другая слева. Пробел: квадрат встанет на мост. Второй квадрат ' +
      'отведи влево до стены и сбрось. Мост уйдёт в стену, первый квадрат провалится и закроет оба ряда.',
    set: battle =>
      build(battle, {
        rows: ['..OO..ZZ#T', '..OO..#ZZT'],
        deck: { x: 4, row: 17, width: 6 },
        plan: ({ cells }) => ({ kind: 'bridge', cells, dx: DECK.slideCells }),
        locks: 2,
        pieces: [PIECE.O, PIECE.O],
      }),
  },
  {
    id: 'half-bridge',
    name: 'Мост роняет половину',
    text:
      'Просто пробел. Мост отъедет вправо: квадрат слева останется без опоры и рухнет в дыру, ' +
      'а правая половина вместе с новой фигурой устоит.',
    set: battle =>
      build(battle, {
        rows: [
          '..OOJ.....',
          '..OOJJJ...',
          '..........',
          '..........',
          '.........T',
          'I.......TT',
          'I#..LLLZZT',
          'II..L#ZZ##',
        ],
        deck: { x: 2, row: 13, width: DECK.widthCells },
        plan: ({ cells }) => ({ kind: 'bridge', cells, dx: DECK.slideCells }),
        locks: 1,
        pieces: [PIECE.T],
      }),
  },
  {
    id: 'waves',
    name: 'Снос волнами',
    text:
      'Три раза влево и пробел: квадрат встанет на опору, которую сейчас снесут. Он закроет два ряда, ' +
      'после них упадёт палка и закроет третий. Вторая волна бьёт больнее.',
    set: battle =>
      build(battle, {
        rows: [
          '.....I....',
          '.....I....',
          '.....I....',
          '...J.IOOS.',
          '#..JJJOOSS',
          '#..iiii##S',
          'ttt##.lll#',
        ],
        deck: { x: 0, row: 14, width: DECK.widthCells },
        plan: work => work,
        locks: 1,
        pieces: [PIECE.O],
      }),
  },
  {
    id: 'section-cut',
    name: 'Сдвиг режет фигуру',
    phase: 1,
    text:
      'Нижние три ряда уедут вправо, и дыра встанет под шестой столбец. X, потом пробел: палка ляжет ровно ' +
      'над этим местом и после сдвига закроет три ряда. Оранжевую фигуру справа граница разрежет пополам.',
    set: battle => build(battle, SPLIT_BY_SECTION),
  },
  {
    id: 'spoiled-scaffold',
    name: 'Сорвать леса',
    text:
      'Пунктиром показаны будущие леса. X, потом пробел: палка встанет поперёк чертежа. Опора фигуру ' +
      'не режет, поэтому в этом столбце её не будет.',
    set: battle =>
      build(battle, {
        rows: ['.TTT.JJJLL', '.#T#ZZ#JL#'],
        plan: () => ({ kind: 'scaffold', cells: deckCells(5, 15, DECK.widthCells) }),
        locks: 1,
        pieces: [PIECE.I],
      }),
  },
];

/* eslint-enable no-magic-numbers */

// Приём сразу, без предупреждения. Фигура возвращается ко входу: поле под ней изменится
function runNow(battle: ArchitectBattle, pick: () => Work | null) {
  const { field, flyer } = battle;
  if (flyer) battle.flyer = launch(field, flyer.t, flyer.look, flyer.id, flyer.dir);
  battle.plan = [];
  const work = pick();
  if (work) performWorks(battle, [work]);
}

// мосту и сносу нужна опора: если её нет, она появляется сразу
function withDeck(battle: ArchitectBattle) {
  if (battle.deck.length) return battle.deck;
  const scaffold = pickScaffold(battle.field);
  battle.deck = scaffold?.kind === 'scaffold' ? addLedges(battle.field, scaffold.cells) : [];
  return battle.deck;
}

export const architectTricks: LegendTrick<ArchitectBattle>[] = [
  {
    id: 'scaffold',
    name: 'Леса',
    text: 'Старая опора пропадает, от стены вырастает новая',
    run: battle =>
      runNow(battle, () => {
        removeLedges(battle.field, battle.deck);
        battle.deck = [];
        return pickScaffold(battle.field);
      }),
  },
  {
    id: 'bridge',
    name: 'Выдвижной мост',
    text: 'Опора уезжает вбок, а блоки остаются в своих столбцах',
    run: battle => runNow(battle, () => pickBridge(withDeck(battle))),
  },
  {
    id: 'demolish',
    name: 'Снос',
    text: 'Опоры не станет, всё, что на ней стояло, рухнет',
    run: battle => runNow(battle, () => pickDemolish(withDeck(battle))),
  },
  {
    id: 'shift',
    name: 'Сдвиг секции',
    text: 'Три ряда уезжают на клетку вбок вместе с блоками',
    run: battle => runNow(battle, () => pickSection(battle.field)),
  },
];
