/** Сингулярность: готовые ситуации стенда. Поле расставлено, остаётся один-два хода */
/* eslint-disable no-magic-numbers -- места на рисунках поля, а не баланс */
import type { Point } from '../../../types';
import { SINGULARITY } from '../../../config/modes/legend-singularity';
import { COLORS, PIECE } from '../../../config/shared/piece-shapes';
import type { Direction } from '../../../arena/direction';
import { fillField } from '../../../arena/field';
import { launch } from '../../../arena/flight';
import type { LegendScene } from '../../../arena/legend';
import { stackQueue } from '../../../arena/piece-queue';
import type { SingularityBattle, Threat } from './singularity-state';

const { I, O, T, S, Z, J, L } = PIECE;
const LOOKS = Object.fromEntries([...'IOTSZJL'].map((sign, t) => [sign, COLORS[t]]));
const NO_EYE_MOVES = 50; // глаз в ситуации не нужен: пусть отдыхает весь пример
const PHASE = { inhale: 1, hunger: 2, spin: 3, horizon: 4 };
const READ_MS = 30_000; // столько первая фигура и окно спасения ждут, пока игрок читает подсказку
const ALMOST_DEAD_HP = 100; // меньше урона одной оболочки

interface Setup {
  top: number; // с какого ряда поля начинается рисунок
  rows: string[];
  pieces: [number, Direction][];
  state?: Partial<SingularityBattle>;
  eye?: { cell: Point; dir: Direction };
  threat?: Threat;
  rescueDirs?: Direction[]; // вход уже занят: откуда ещё можно зайти
}

function arrange(battle: SingularityBattle, { top, rows, pieces, state, eye, threat, rescueDirs }: Setup) {
  battle.events = []; // переход к стадии уже позади, показывать его не нужно
  const below = battle.field.height - top - rows.length;
  fillField(battle.field, [...rows, ...Array<string>(below).fill('')], LOOKS);
  const { next } = battle.queue;
  stackQueue(
    battle.queue,
    pieces.map(([t]) => t),
  );
  battle.queue.next = [...battle.queue.next.slice(0, pieces.length), ...next];
  pieces.forEach(([, dir], i) => (battle.queue.next[i].dir = dir));
  Object.assign(battle, { eyeRest: NO_EYE_MOVES, ...state });
  if (eye) {
    battle.eye = { ...eye, left: SINGULARITY.eye.openMoves };
    battle.events.push({ kind: 'eyeOpened', ...eye });
  }
  if (threat) {
    battle.threat = { ...threat }; // отсчёт меняет её на месте
    battle.events.push({ kind: 'threatened', threat: { ...threat } });
  }
  if (rescueDirs) {
    Object.assign(battle, { stage: 'flight', rescue: { left: READ_MS, dirs: rescueDirs } });
    battle.events.push({ kind: 'rescueOpened', piece: battle.queue.next[0], dirs: rescueDirs });
  } else hangFirst(battle);
}

// Первая фигура уже на поле и висит у входа, но клавиши её слушаются
function hangFirst(battle: SingularityBattle) {
  const { t, look, id, dir } = battle.queue.next.shift()!;
  const flyer = launch(battle.field, t, look, id, dir);
  Object.assign(battle, { flyer, stage: 'flight', fallTime: -READ_MS });
  battle.events.push({ kind: 'spawned', flyer: { ...flyer } });
}

const scene = (
  texts: Pick<LegendScene, 'id' | 'name' | 'text' | 'phase'>,
  setup: Setup,
): LegendScene<SingularityBattle> => ({
  ...texts,
  set: battle => arrange(battle, setup),
});

export const SCENES = [
  scene(
    {
      id: 'face',
      name: 'Первая грань',
      text: 'Сверху не хватает палки. Пробел положит её, грань засветится. Потом F: грань сгорит и ударит босса.',
    },
    {
      top: 5,
      rows: ['.......J....L.......', '.......J....L.......', '......TBBBBBB.......', '.....TTBBBBBB.......'],
      pieces: [
        [I, 'down'],
        [T, 'left'],
      ],
    },
  ),
  scene(
    {
      id: 'corner',
      name: 'Обними угол',
      text: 'Уголок закроет угол и сразу две грани. Поверни его клавишей A, сдвинь на две клетки влево и бросай.',
    },
    {
      top: 5,
      rows: [
        '...........SS.......',
        '.........IIII.......',
        '.......BBBBBB.......',
        '......JBBBBBB.......',
        '.....JJBBBBBB.......',
        '......JBBBBBB.......',
        '......OBBBBBB.......',
        '......OBBBBBB.......',
      ],
      pieces: [
        [L, 'down'],
        [O, 'left'],
      ],
    },
  ),
  scene(
    {
      id: 'eye',
      name: 'Удар в глаз',
      text: 'Справа открылся глаз. Сдвинь квадрат на клетку вверх и бросай прямо в него.',
    },
    {
      top: 6,
      rows: ['........TTT.........', '.......BBBBBB.......'],
      pieces: [
        [O, 'left'],
        [L, 'up'],
      ],
      eye: { cell: [13, 8], dir: 'left' },
    },
  ),
  scene(
    {
      id: 'flyBy',
      name: 'Промах с пользой',
      text: 'Дыру сверху засыпало. Уведи квадрат влево до упора и бросай мимо: куб втянет его и подлечится, но дёрнет к себе и всю постройку.',
    },
    {
      top: 4,
      rows: ['.........ZZ.........', '........SS..........', '.......JJ.TTT.......'],
      pieces: [
        [O, 'down'],
        [I, 'left'],
      ],
      state: { hp: SINGULARITY.hp - SINGULARITY.damage.shell },
    },
  ),
  scene(
    {
      id: 'shell',
      name: 'Замкни оболочку',
      text: 'Свободна одна клетка сверху. Переверни фигуру клавишей A и бросай: контур взорвётся, а остатки втянет к кубу.',
    },
    {
      top: 6,
      rows: [
        '......LLL.OOII......',
        '......JBBBBBBI......',
        '...SSSJBBBBBBI......',
        '....SSJBBBBBBZ......',
        '......OBBBBBBZTT....',
        '......OBBBBBBSTT....',
        '......OBBBBBBS......',
        '......OLLLJJJS......',
        '........ZZ..........',
        '.........ZZ.........',
      ],
      pieces: [
        [T, 'down'],
        [I, 'left'],
      ],
    },
  ),
  scene(
    {
      id: 'charge',
      name: 'Заряд поворота',
      text: 'Верхняя грань готова. Нажми F: третья метка даст заряд. Потом Q или E: фигура зайдёт с соседнего края.',
    },
    {
      top: 5,
      rows: [
        '........SS..........',
        '.......SSTTTJ.......',
        '.......BBBBBBJ......',
        '.......BBBBBBJ......',
        '.......BBBBBBJ......',
      ],
      pieces: [
        [J, 'down'],
        [O, 'left'],
      ],
      state: { marks: 2 },
    },
  ),
  scene(
    {
      id: 'inhale',
      name: 'Вдох помогает',
      phase: PHASE.inhale,
      text: 'Бросай квадрат снизу. Сразу после этого куб вдохнёт: два висящих блока закроют дыры, и контур взорвётся.',
    },
    {
      top: 5,
      rows: [
        '.........T..........',
        '......LLL.OOII......',
        '......JBBBBBBI......',
        '......JBBBBBBI......',
        '......JBBBBBBZ......',
        '......OBBBBBB.Z.....',
        '......OBBBBBBS......',
        '......OBBBBBBS......',
        '......OLL..JJS......',
      ],
      pieces: [
        [O, 'up'],
        [T, 'left'],
      ],
      threat: { kind: 'inhale', left: 1 },
    },
  ),
  scene(
    {
      id: 'gulp',
      name: 'Пусть подавится',
      phase: PHASE.hunger,
      text: 'Куб откроет пасть слева через две фигуры. Дострой грань квадратом, и он подавится. F успеет разрядить её раньше.',
    },
    {
      top: 7,
      rows: [
        '......JBBBBBB.......',
        '.....JJBBBBBB.......',
        '.......BBBBBB.......',
        '.......BBBBBB.......',
        '.....ZZBBBBBB.......',
        '......ZBBBBBB.......',
      ],
      pieces: [
        [O, 'right'],
        [L, 'down'],
      ],
      threat: { kind: 'gulp', left: 2, dir: 'right' },
    },
  ),
  scene(
    {
      id: 'spin',
      name: 'Башня едет к входу',
      phase: PHASE.spin,
      text: 'После этой фигуры куб повернётся, и башня слева перекроет верхний вход. Нажми F дважды: она станет ниже. Не успеешь, спасёт Q или E.',
    },
    {
      top: 7,
      rows: [
        '.....JJBBBBBB.......',
        '.....JJBBBBBB.......',
        '.IIIIOOBBBBBB.......',
        '.SSTTOOBBBBBB.......',
        '.....ZZBBBBBB.......',
        '.....ZZBBBBBB.......',
      ],
      pieces: [
        [T, 'left'],
        [O, 'down'],
      ],
      threat: { kind: 'spin', left: 1, quarter: 1 },
      state: { charge: 1 },
    },
  ),
  scene(
    {
      id: 'grow',
      name: 'Последний шанс',
      phase: PHASE.spin,
      text: 'Через четыре фигуры куб вырастет и съест всё, что лежит вплотную. Палка снизу замкнёт контур раньше.',
    },
    {
      top: 5,
      rows: [
        '........TTT.........',
        '......LLLTOOII......',
        '......JBBBBBBI......',
        '.....SJBBBBBBI......',
        '.....SJBBBBBBZ......',
        '.....SOBBBBBBZZ.....',
        '......OBBBBBBSZ.....',
        '......OBBBBBBS......',
        '......OL....JS......',
        '......LL....JJ......',
      ],
      pieces: [
        [I, 'up'],
        [O, 'right'],
        [S, 'down'],
        [Z, 'left'],
      ],
      state: { hp: SINGULARITY.hp * SINGULARITY.phases[PHASE.horizon] },
      threat: { kind: 'grow', left: SINGULARITY.warnMoves.grow },
    },
  ),
  scene(
    {
      id: 'finale',
      name: 'Последний заряд',
      phase: PHASE.horizon,
      text: 'Слева квадрату уже не войти, а снизу не хватает двух клеток. Жми Q: он зайдёт снизу. Потом пробел.',
    },
    {
      top: 5,
      rows: [
        '.....LLLTTTSSOO.....',
        '.....LBBBBBBBBO.....',
        '....JJBBBBBBBBO.....',
        '....JZBBBBBBBBI.....',
        '.IIIIZBBBBBBBBI.....',
        '.TTTZZBBBBBBBBI.....',
        '....OOBBBBBBBBI.....',
        '....OOBBBBBBBBJ.....',
        '.....SBBBBBBBBJ.....',
        '.....SSZZ..LLJJ.....',
      ],
      pieces: [
        [O, 'right'],
        [T, 'down'],
      ],
      state: { hp: ALMOST_DEAD_HP, charge: 1 },
      rescueDirs: ['down', 'up'],
    },
  ),
];
