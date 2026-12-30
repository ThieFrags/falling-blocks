/** Магнитуда: готовые ситуации и поле для вкладки «Облик» */
import { MAGNITUDE_LOOKS } from '../../../config/modes/legend-magnitude';
import { COLORS, PIECE } from '../../../config/shared/piece-shapes';
import { opposite } from '../../../arena/direction';
import { type Block, fillField } from '../../../arena/field';
import { advance, launch } from '../../../arena/flight';
import type { LegendScene } from '../../../arena/legend';
import { flipStructure } from '../../../arena/mechanics/gravity-flip';
import { stackQueue } from '../../../arena/piece-queue';
import { type MagnitudeBattle, refreshThreat } from './turn-poles';

const { I, O, T, S, Z, J, L } = PIECE;
const PIN_SIGN = 'A';
// буква: цвет этой фигуры, 'm' мусор, '=' серая полоса, 'A' отмеченный блок
const LOOKS: Record<string, string> = {
  I: COLORS[I],
  O: COLORS[O],
  T: COLORS[T],
  S: COLORS[S],
  Z: COLORS[Z],
  J: COLORS[J],
  L: COLORS[L],
  [PIN_SIGN]: COLORS[L],
  m: MAGNITUDE_LOOKS.junk,
  '=': MAGNITUDE_LOOKS.strip,
};

function markedBlock({ field }: MagnitudeBattle, rows: string[]): Block | null {
  const line = rows.findIndex(row => row.includes(PIN_SIGN));
  return line < 0 ? null : field.blocks[field.height - rows.length + line][rows[line].indexOf(PIN_SIGN)];
}

interface Setup {
  rows: string[]; // как постройка стоит на полу
  left?: number; // фигур до смены
  next?: number[];
  isHanging?: boolean; // притянута к потолку, фигуры летят вверх
}

function arrange(battle: MagnitudeBattle, { rows, left, next = [], isHanging = false }: Setup) {
  const { field, schedule, queue } = battle;
  fillField(field, rows, LOOKS);
  const block = markedBlock(battle, rows);
  if (block) battle.pin = { block, isStuck: false };
  if (isHanging) {
    schedule.dir = opposite(schedule.dir);
    flipStructure(field, schedule.dir);
  }
  if (left) schedule.left = left;
  stackQueue(queue, next, schedule.dir);
  battle.events = []; // ситуация начинается сразу, без показа перехода в её фазу
}

const SIDE_CAVE = {
  rows: ['...JJJJJJ.', 'TT......J.', 'TTT.....LL', 'SSTT.OO.LL', 'SSSS.OOLLL'],
  left: 1,
  next: [O, T, L],
};

export const magnitudeScenes: LegendScene<MagnitudeBattle>[] = [
  {
    id: 'column',
    name: 'Столбец из заметки',
    text: 'До смены одна фигура. Нажми пробел: просвет в левом столбце забьётся мусором, а сам столбец улетит к потолку. Между блоками всё та же одна клетка. Открытые места между столбцами останутся пустыми.',
    set: battle =>
      arrange(battle, {
        rows: ['.T......L.', '........L.', '.T.....LL.', '.T.....LL.'],
        left: 1,
        next: [O, T, J],
      }),
  },
  {
    id: 'last-move',
    name: 'Последний ход',
    text: 'Осталась одна фигура. Палка в колодце справа (вверх, вправо до стены, пробел) сразу снимет два ряда, но под навесом останутся три дырки, и мусор дополнит ряд до серой полосы. Другой путь: подвинь палку к навесу, разбей его киркой (F), а палку убери в Hold (C).',
    set: battle =>
      arrange(battle, {
        rows: ['..LL......', '..L.......', 'JJL.TT....', 'JTT.TTTZZ.', 'JSSTTOOZZ.', 'SSTTTOOII.'],
        left: 1,
        next: [I, O, T, L],
      }),
  },
  {
    id: 'strip',
    name: 'Серая полоса',
    text: 'Два нижних ряда дополнил мусор, сами они не исчезнут. Подвинь квадрат к правой стене и сбрось: твой ряд соберётся, и трещина уйдёт в соседнюю полосу. Урон только за твой ряд. Вторая полоса останется: дальше соседнего ряда трещина не идёт.',
    set: battle =>
      arrange(battle, {
        rows: ['JJJTTT.S..', 'LLLTSSZZ..', '==========', '=========='],
        next: [O, T, I],
      }),
  },
  {
    id: 'pin',
    name: 'Залипший блок',
    phase: 1,
    text: 'Отмеченный блок справа внизу залипнет. Нажми пробел и смотри смену: он останется у пола. Потом поставь палку торчком в щель слева. Блок отлипнет, долетит до своего места, и соберутся сразу два ряда.',
    set: battle =>
      arrange(battle, {
        rows: ['ZZ.SSTTTLL', 'ZZ.SSJJJLA'],
        left: 1,
        next: [O, I, T, S],
      }),
  },
  {
    id: 'covered',
    name: 'Дырка: любая под блоком',
    text: 'Правило, которое сейчас в бою. Под навесом есть боковой вход, но клетки всё равно под блоком. Нажми пробел: забьёт всю пещеру.',
    set: battle => arrange(battle, SIDE_CAVE),
  },
  {
    id: 'enclosed',
    name: 'Дырка: только закрытая',
    text: 'То же поле, другое правило для сравнения: пещеру с боковым входом босс не трогает. Нажми пробел и сравни, сколько мусора.',
    set(battle) {
      battle.holeKind = 'enclosed';
      arrange(battle, SIDE_CAVE);
    },
  },
];

// фигура на полпути, чтобы было видно, к какому полюсу она летит
const SHOWN_STEPS = 6;

export function showcase(battle: MagnitudeBattle) {
  const isCalm = battle.phase === 0;
  arrange(battle, {
    rows: isCalm
      ? ['.....LLL..', 'TT....SL..', 'TTT..SSZZ.', 'J.JJOOZZ.I', '==========', 'JJ.TTOOL.I']
      : ['.JJ.......', '.JTTT..LL.', 'ZZ.TOO..L.', 'SZZLOOSSL.', '==========', 'ASSLL..TTT'],
    left: 1,
    next: [T, I, S, L, Z],
    isHanging: false,
  });
  refreshThreat(battle, true);
  const { field, schedule, queue } = battle,
    piece = queue.next.shift()!;
  battle.flyer = launch(field, piece.t, piece.look, piece.id, schedule.dir);
  for (let i = 0; i < SHOWN_STEPS; i++) advance(field, battle.flyer);
}
