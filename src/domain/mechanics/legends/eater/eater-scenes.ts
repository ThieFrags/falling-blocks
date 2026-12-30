/** Пожиратель фигур: готовые ситуации и поле для вкладки «Облик» */
import type { Point } from '../../../types';
import { COLORS, PIECE } from '../../../config/shared/piece-shapes';
import { BOSS_DAMAGE } from '../../../config/modes/boss-fight';
import { EATER, EATER_LEFTOVERS } from '../../../config/modes/legend-eater';
import type { Direction } from '../../../arena/direction';
import { fillField } from '../../../arena/field';
import { launch } from '../../../arena/flight';
import type { LegendScene } from '../../../arena/legend';
import { standBody } from '../../../arena/mechanics/body-in-field';
import { stackQueue } from '../../../arena/piece-queue';
import { DIGEST_PHASE, type EaterBattle, LAST_PHASE } from './eater-state';

// '@' тело, '+' нарост, '*' левый верхний угол места прыжка; буквы: цвета фигур, '#' мусор
const LOOKS: Record<string, string> = {
  '#': 'junk',
  ...Object.fromEntries(Object.entries(PIECE).map(([name, t]) => [name, COLORS[t]])),
};
const columnsOf = (picture: string, sign: string) =>
  [...picture].flatMap((mark, x) => (mark === sign ? [x] : []));
const [DOT]: Point[][] = EATER_LEFTOVERS[PIECE.O];
const dropsTo = (columns: number[], look: string) => columns.map(x => ({ shape: DOT, look, x }));

interface Setup {
  rows: string[]; // прижаты к низу
  queue: number[];
  order?: { t: number; left: number; side?: Direction };
  rest?: number; // пасть закрыта, до прыжка столько укладок
  spits?: string; // 'v' над столбцами
  meal?: string; // 'v' там, куда на следующем ходу вернётся съеденный квадрат
}

function arrange(battle: EaterBattle, { rows, queue, order, rest, spits = '', meal }: Setup) {
  const { field, body } = battle,
    top = field.height - rows.length;
  const signs = (sign: string) =>
    rows.flatMap((row, y) => columnsOf(row, sign).map((x): Point => [x, top + y]));
  [body.x, body.y] = signs('@')[0];
  body.growths = signs('+').map(([x, y]) => [x - body.x, y - body.y]);
  field.body.clear();
  fillField(field, rows, LOOKS);
  standBody(field, body);
  stackQueue(battle.queue, queue);
  Object.assign(battle, {
    order: order ? { t: order.t, left: order.left } : null,
    side: order?.side ?? 'up',
    rest: rest ? { left: rest } : null,
    nextSpot: signs('*')[0] ?? null,
    spits: dropsTo(columnsOf(spits, 'v'), 'junk'),
    meals: meal
      ? [
          {
            t: PIECE.O,
            look: COLORS[PIECE.O],
            left: 1,
            drops: dropsTo(columnsOf(meal, 'v'), COLORS[PIECE.O]),
          },
        ]
      : [],
    // пасть вверх только в начале боя, а здесь он уже идёт
    ordersMade: EATER.order.upOrders,
  });
}

export const eaterScenes: LegendScene<EaterBattle>[] = [
  {
    id: 'well',
    name: 'Палка: в колодец или в пасть',
    text: `Справа готов колодец. Палка туда: четыре ряда разом, −${BOSS_DAMAGE.rows.at(-1)}, но заказ останется голодным. Палка в пасть: −${EATER.damage.feed}, ход он пропустит, а колодец подождёт следующую. Попробуй оба.`,
    set: battle =>
      arrange(battle, {
        rows: [
          '...@@@....',
          '...@@@....',
          '...@@@....',
          'JJJTTTSSO.',
          'LLJOOTTSO.',
          'LIIIIZZSO.',
          'LOOJJJZZO.',
        ],
        queue: [PIECE.I, PIECE.O, PIECE.T, PIECE.L, PIECE.S],
        order: { t: PIECE.I, left: 2 },
        spits: '.v...v..v.',
      }),
  },
  {
    id: 'trap',
    name: 'Почти пойман',
    text: `Пасть закрыта, три метки из четырёх уже погасли: пол тоже считается. Сдвинь квадрат на клетку вправо и сбрось, последняя закроется: −${EATER.damage.trap}.`,
    set: battle =>
      arrange(battle, {
        rows: ['...T......', '..TTT.....', 'S.@@@..*..', 'SS@@@.....', '.S@@@.....'],
        queue: [PIECE.O, PIECE.L, PIECE.T, PIECE.S],
        rest: 2,
      }),
  },
  {
    id: 'missed',
    name: 'Заказ пропущен',
    text: 'Последний ход заказа, а палки в руках нет. Сбрось квадрат мимо пасти: он отгрызёт ближайшие блоки и выплюнет их в отмеченные столбцы.',
    set: battle =>
      arrange(battle, {
        rows: ['...@@@....', 'L..@@@JJJ.', 'LLL@@@..J.'],
        queue: [PIECE.O, PIECE.S, PIECE.T, PIECE.L],
        order: { t: PIECE.I, left: 1 },
        spits: 'v......v.v',
      }),
  },
  {
    id: 'burp',
    name: 'Квадрат вернулся',
    phase: DIGEST_PHASE,
    text: 'В животе квадрат, и он вот-вот вернётся четырьмя блоками. Просто сбрось фигуру: один из них сам закроет последнюю метку ловушки.',
    set: battle =>
      arrange(battle, {
        rows: ['....T.....', '...TTT....', '.S.@@@.*..', '.SS@@@....', '..S@@@#...'],
        queue: [PIECE.O, PIECE.J, PIECE.T, PIECE.I],
        rest: EATER.rest.moves + EATER.rest.fedBonus,
        meal: 'vvv...v...',
      }),
  },
  {
    id: 'side',
    name: 'Пасть сбоку',
    text: 'Просит квадрат и открыл пасть вправо. Сдвинь фигуру на клетку вправо и сбрось рядом с ним: проглотит, а наросты отвалятся.',
    set: battle =>
      arrange(battle, {
        rows: ['..+.......', '.+@@@.....', '..@@@...T.', '..@@@..TTT'],
        queue: [PIECE.O, PIECE.I, PIECE.S, PIECE.L],
        order: { t: PIECE.O, left: 2, side: 'right' },
        spits: 'v....v...v',
      }),
  },
  {
    id: 'wrong',
    name: 'Чужая фигура',
    text: 'Просит палку, а выходит Z. Сбрось её прямо в пасть: урона нет, на боку набухнет почка. Займи её место следующей фигурой, и она лопнет, а не успеешь, станет наростом.',
    set: battle =>
      arrange(battle, {
        rows: ['...@@@....', '...@@@....', 'JJJ@@@.SS.'],
        queue: [PIECE.Z, PIECE.O, PIECE.I, PIECE.L],
        order: { t: PIECE.I, left: EATER.order.moves },
        spits: '.v.....vv.',
      }),
  },
  {
    id: 'spot',
    name: 'Занять место прыжка',
    text: 'Сейчас он прыгнет в отмеченное место. Сбрось туда квадрат: прыгать станет некуда, он останется и откроет пасть с другой стороны.',
    set: battle =>
      arrange(battle, {
        rows: ['@@@.*.....', '@@@.......', '@@@.......'],
        queue: [PIECE.O, PIECE.I, PIECE.T, PIECE.L],
        rest: 1,
      }),
  },
  {
    id: 'snag',
    name: 'Подавился и попался',
    phase: LAST_PHASE,
    text: `Три метки закрыты, а вместо четвёртой открытая пасть. Просто сбрось квадрат: он застрянет, −${EATER.damage.feed} и следом −${EATER.damage.trap}.`,
    set: battle =>
      arrange(battle, {
        rows: ['J.....*...', 'JJ........', '.J.@@@....', '.SS@@@LL..', 'SS.@@@.L..'],
        queue: [PIECE.O, PIECE.T, PIECE.I, PIECE.J],
        order: { t: PIECE.O, left: 2 },
        spits: 'v...v....v',
      }),
  },
  {
    id: 'gnaw',
    name: 'Прогрызает дорогу',
    phase: LAST_PHASE,
    text: `Пасть завалена, но закрыть её он уже не может: съест крышу сам и снова попросит фигуру. Накорми, и он сразу прыгнет. А чужая фигура его полечит: +${EATER.last.heal}.`,
    set: battle =>
      arrange(battle, {
        rows: ['ZZ.....TTT', '.ZZLLLSST.', 'IIIILOSSOO', 'J..@@@.TOO', 'JJJ@@@.TT.', 'OO.@@@.T..'],
        queue: [PIECE.T, PIECE.L, PIECE.O, PIECE.S],
      }),
  },
];

const LOOK_BY_PHASE: (Setup & { flyer: number })[] = [
  {
    rows: [
      '...!......',
      '..........',
      '..........',
      '..........',
      '..........',
      '...@@@....',
      '...@@@..J.',
      'L..@@@..J.',
      'LOO.TTTJJ.',
      '.LOOZTIIII',
      'OO.SSZZLLL',
    ],
    flyer: PIECE.I,
    queue: [PIECE.T, PIECE.S, PIECE.O, PIECE.L, PIECE.J],
    order: { t: PIECE.I, left: EATER.order.moves },
    spits: '.v.....v.v',
  },
  {
    rows: [
      '......!...',
      '..........',
      '..........',
      '..........',
      '.....+....',
      '...@@@....',
      '..+@@@....',
      'S..@@@....',
      'SSTTT..ZZ.',
      '.SIIIITLLL',
      'O.JJJZTTLL',
    ],
    flyer: PIECE.J,
    queue: [PIECE.L, PIECE.I, PIECE.O, PIECE.T, PIECE.S],
    order: { t: PIECE.J, left: 2, side: 'right' },
    spits: 'v......v.v',
    meal: '.vv.v...v.',
  },
  {
    rows: [
      '...!......',
      '..........',
      '..........',
      '..........',
      '*.........',
      '...@@@....',
      '...@@@S...',
      'Z..@@@SS..',
      'ZZOOTTTS..',
      '.ZOO.TJJJ.',
      'LLLIIII.J.',
    ],
    flyer: PIECE.L,
    queue: [PIECE.T, PIECE.S, PIECE.O, PIECE.I, PIECE.J],
    order: { t: PIECE.L, left: 2 },
    spits: '.v.....v.v',
  },
];

// картинка без ходов: фигура летит к пасти, у раздувшегося в животе квадрат
export function eaterShowcase(battle: EaterBattle) {
  const { rows, flyer, ...setup } = LOOK_BY_PHASE[battle.phase],
    top = battle.field.height - rows.length,
    y = rows.findIndex(row => row.includes('!'));
  arrange(battle, { rows, ...setup });
  battle.flyer = {
    ...launch(battle.field, flyer, COLORS[flyer], battle.queue.made++, 'down'),
    x: rows[y].indexOf('!'),
    y: top + y,
  };
  battle.stage = 'flight';
}
