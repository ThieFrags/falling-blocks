/** страницы обучения */
import type { ReactNode } from 'react';
import type { ToolKey } from '../../../domain/types';
import {
  decimal,
  keys,
  percent,
  plural,
  resources,
  seconds,
  secondsShort,
} from '../../../domain/common/utils';
import { COLOR_BLAST } from '../../../domain/config/shared/color-blasts';
import { DIFFICULTIES } from '../../../domain/config/shared/difficulty-levels';
import { COLORS } from '../../../domain/config/shared/piece-shapes';
import { RESOURCE_INCOME } from '../../../domain/config/shared/resource-income';
import { TOOLS } from '../../../domain/config/shared/tool-prices';
import { QUIZ_STREAK, SKIP_PENALTY } from '../../../domain/config/modes/quiz-questions';
import { COMBO_LAYERS, RHYTHM_MODES } from '../../../domain/config/modes/rhythm-timing';
import { SECOND_PHASE_HEALTH_SHARE } from '../../../domain/config/modes/boss-phases';
import { BOSS_JUNK, BOSS_SKIP_PENALTY } from '../../../domain/config/modes/boss-fight';
import { RUN_FLOORS } from '../../../domain/config/modes/rogue-floors';
import { FURY } from '../../../domain/config/modes/rogue-fury';
import { PRANK_TIMING } from '../../../domain/config/modes/rogue-pranks';
import { RELIC_LIMIT, REWARD_CHOICE, START_SOUVENIRS } from '../../../domain/config/modes/rogue-rewards';
import { UPGRADER } from '../../../domain/config/modes/rogue-upgrader';
import { RISKS } from '../../../domain/content/risks';
import { SHOP_PRICES } from '../../../domain/config/modes/rogue-shop-prices';
import { ACHIEVEMENTS } from '../../../domain/content/achievements';
import { BOSS_ORDER } from '../../../domain/content/bosses';
import {
  DOOR_REWARDS,
  FLOOR_CURSES,
  RELICS,
  ROOMS,
  SOUVENIRS,
  UPGRADES,
  cardOf,
  runIncome,
} from '../../../domain/content/cards';
import { CLIMB_STEPS } from '../../../domain/content/climb';
import { PRANKS } from '../../../domain/content/pranks';
import { describeSpeed } from '../../../domain/rules/difficulty';
import { drawBlock } from '../../canvas/field/block';
import { drawBossSprite } from '../../canvas/sprites/boss-sprites';
import { icon } from '../../canvas/sprites/icons';
import { drawParryMark } from '../../canvas/field/throws';
import { drawSpin } from '../../canvas/items/voxels';
import { el } from '../../common/dom';
import { DISPLAY_FONT } from '../../common/fonts';
import { InfoRow } from '../common/info-row';
import { Picture } from '../common/picture';
import type { Pictured } from '../common/picture';
import { keysOf } from '../key-names';
import { ToolHelp } from './tool-help';
import type { Brush } from '../../canvas/pixi/brush';

export interface GuidePage {
  group: string; // раздел
  title: string;
  draw?: (c: Brush) => void; // рисунок сверху
  text: () => string[]; // пункты
  rows?: () => ReactNode; // строки с картинками под ними
}

// кисти для рисунков, поле 280×100
function art(c: Brush) {
  const block = (x: number, y: number, color: string) => drawBlock(c, x, y, color, 20);
  const many = (cells: number[][], color: string) => cells.forEach(([x, y]) => block(x, y, color));
  const say = (text: string, x: number, y: number, size = 16, color = '#e8ecff') => {
    c.fillStyle = color;
    c.font = `700 ${size}px ${DISPLAY_FONT}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(text, x, y);
  };
  return { block, many, say };
}

const Row = ({ of, name, text }: { of: Pictured; name: string; text: string }) => (
  <InfoRow picture={<Picture of={of} />} name={name} text={text} />
);

// строки для сборок рогалика собираются из карточек, поэтому новые появятся здесь сами
const BUILDS = [...new Set(Object.values(RELICS).map(relic => relic.build))];

function BuildRow({ build }: { build: string }) {
  const names = (cards: Record<string, { name: string; build?: string }>) =>
    Object.values(cards)
      .filter(card => card.build === build)
      .map(card => card.name)
      .join(', ');
  const upgrades = names(UPGRADES);
  const relic = Object.values(RELICS).find(r => r.build === build)!;
  return (
    <Row
      of={relic}
      name={build}
      text={(upgrades && `Обычные: ${upgrades}. `) + `Редкие: ${names(RELICS)}.`}
    />
  );
}

// «8, 16 и 32»
const LAYERS = new Intl.ListFormat('ru').format(COMBO_LAYERS.map(String));

const toolRows = (tools: ToolKey[]) => tools.map(tool => <ToolHelp key={tool} tool={tool} />);

export const GUIDE: GuidePage[] = [
  {
    group: 'Основы',
    title: 'Как играть',
    draw(c) {
      const { many, say } = art(c);
      many(
        [
          [1, 1],
          [2, 1],
          [3, 1],
          [2, 0],
        ],
        COLORS[2],
      );
      many(
        [
          [9, 0],
          [9, 1],
          [9, 2],
          [8, 2],
        ],
        COLORS[6],
      );
      for (let x = 0; x < 14; x++) if (x !== 6) many([[x, 4]], COLORS[x % 7]);
      many(
        [
          [6, 2],
          [6, 3],
        ],
        '#ffffff30',
      );
      say('↓', 130, 28, 22);
    },
    text: () => [
      'Складывай фигуры так, чтобы ряд заполнился целиком: он взорвётся и принесёт очки.',
      `Двигать: ${keysOf('left')} и ${keysOf('right')}. Повернуть: ${keysOf('rot')}, обратно ${keysOf('ccw')}, на 180° ${keysOf('half')}.`,
      `Ускорить: ${keysOf('down')}. Сбросить и закрепить: ${keysOf('drop')}. Отложить фигуру (Hold): ${keysOf('hold')}.`,
      'На дне у фигуры есть полсекунды: успей подвинуть или докрутить. Она белеет, пока время выходит.',
      `Пауза: ${keysOf('pause')}. Любую клавишу можно сменить в настройках.`,
    ],
  },
  {
    group: 'Основы',
    title: 'Режимы и вопросы',
    draw(c) {
      const { many, say } = art(c);
      many(
        [
          [2, 2],
          [3, 2],
          [4, 2],
          [3, 1],
        ],
        COLORS[2],
      );
      say('🔒', 70, 14, 20);
      say('→', 140, 50, 26);
      say('?', 210, 50, 54, '#ffd166');
    },
    text: () => [
      '«Классика» это просто тетрис: фигуры, ряды и уровни. Вопросов, крафта, взрывов, радуги, комбо и T-spin в ней нет, бонусы работают в остальных режимах.',
      'В режиме «Вопросы» перед стартом выбери тему и сложность. Случайная тема выпадает на каждую партию.',
      'В «Ритмике» и битве с боссом вопросы можно включить или выключить.',
      'Иногда на фигуре замок 🔒. Чтобы повернуть её, уронить, отложить или заменить динамитом, сначала ответь на вопрос.',
      'Отвечай клавишами 1–4 или нажатием. Фигура в это время продолжает падать.',
      'Верный ответ выполняет действие. Ошибка сразу роняет фигуру как есть.',
      `Фигура легла, а ответа не было: это пропуск. Получишь знак «STOP» и штраф: снизу поднимется мусор, за пропуски подряд ${SKIP_PENALTY.rows.join(', ')} ряда, и ${seconds(SKIP_PENALTY.hasteMs)} всё падает в ${decimal(SKIP_PENALTY.haste)} раза быстрее.`,
      `В битве пропуск лечит босса на ${percent(BOSS_SKIP_PENALTY.healShare)}% и злит его на ${seconds(BOSS_SKIP_PENALTY.rageMs)}. Любой ответ, даже неверный, пропуском не считается.`,
    ],
  },
  {
    group: 'Основы',
    title: 'T-spin и комбо',
    draw(c) {
      const { many, say } = art(c);
      for (let x = 2; x < 12; x++) if (![5, 6, 7].includes(x)) many([[x, 3]], COLORS[(x * 3) % 7]);
      for (let x = 2; x < 12; x++) if (x !== 6) many([[x, 4]], COLORS[(x * 5) % 7]);
      many([[7, 2]], COLORS[4]);
      many(
        [
          [5, 3],
          [6, 3],
          [7, 3],
          [6, 4],
        ],
        COLORS[2],
      );
      say('↻', 126, 26, 26, '#ffd166');
    },
    text: () => [
      'T-spin: докрути фигуру T в щель так, чтобы рядом с ней было тесно. Ряд, собранный таким поворотом, стоит намного дороже.',
      'Комбо: каждая фигура подряд, которая убрала ряд или взорвала группу, добавляет очков. Пустая фигура сбивает счёт.',
      'Работает во всех режимах.',
    ],
  },
  {
    group: 'Бонусы',
    title: 'Бонус: цветной взрыв',
    draw(c) {
      const { many, say } = art(c);
      const list: number[][] = [];
      for (let x = 0; x < 4; x++) for (let y = 2; y < 5; y++) list.push([x + 1, y]);
      many(list, COLORS[5]);
      say(String(COLOR_BLAST.minCells), 60, 20, 22, '#ffd166');
      say('→', 145, 70, 26);
      say('💥', 220, 65, 46);
    },
    text: () => [
      `Собери рядом ${COLOR_BLAST.minCells} или больше клеток одного цвета: они взорвутся. Это примерно три фигуры.`,
      'Касаться клетки должны боками, по диагонали не считается.',
      `Когда в группе уже ${plural(COLOR_BLAST.minCells - COLOR_BLAST.highlightBefore, 'клетка', 'клетки', 'клеток')}, на них появляются белые рамки.`,
      'Блоки сверху падают вниз и могут устроить цепную реакцию: чем длиннее цепь, тем больше очков.',
    ],
  },
  {
    group: 'Бонусы',
    title: 'Бонус: крафт',
    rows: () => toolRows(keys(TOOLS).filter(tool => !TOOLS[tool].runOnly)),
    text: () => [
      `За каждый убранный ряд выпадают ${resources(RESOURCE_INCOME.perRow)}: палки, железо или порох. За цветной взрыв тоже ${RESOURCE_INCOME.perColorBlast}.`,
      'Предметы лежат в панели под полем. Хватает ресурсов: предмет загорается. Нажми его или клавишу, и он сразу в деле.',
    ],
  },
  {
    group: 'Бонусы',
    title: 'Бонус: серия ответов',
    draw(c) {
      const { block, say } = art(c);
      for (let i = 0; i < 5; i++) {
        block(i * 2 + 2, 2, i === 2 ? COLORS[1] : i === 4 ? COLORS[4] : COLORS[3]);
        say(String(i + 1), i * 40 + 50, 50, 13, '#0c1020');
      }
      say('⏳', 130, 20, 24);
      say('⚡', 210, 20, 24);
    },
    text: () => [
      'Отвечай верно несколько раз подряд.',
      `${QUIZ_STREAK.slowdownAt} подряд: падение замедляется на ${seconds(QUIZ_STREAK.slowdownMs)}.`,
      `${QUIZ_STREAK.laserAt} подряд: лазерный залп со всех сторон сжигает нижний ряд, и серия начинается заново.`,
      'Ошибка, «Отмена» или пропущенный вопрос обнуляют серию. Счётчик «Серия» виден сбоку.',
    ],
  },
  {
    group: 'Бонусы',
    title: 'Бонус: радужный блок',
    draw(c) {
      const { many, say } = art(c);
      many([[2, 1]], 'rb');
      many(
        [
          [2, 2],
          [9, 4],
          [11, 4],
        ],
        COLORS[4],
      );
      for (let x = 0; x < 14; x++) if (![2, 9, 11].includes(x)) many([[x, 4]], COLORS[[0, 2, 3, 5][x % 4]]);
      say('↓', 50, 8, 16);
    },
    text: () => [
      'Иногда в фигуре есть клетка со звездой ★.',
      'Она запоминает цвет блока, на который упала.',
      'Собери ряд с этой клеткой, и со всего поля исчезнут блоки запомненного цвета.',
      'Если под ней пусто до самого дна, уберётся самый частый цвет.',
    ],
  },
  {
    group: 'Режимы',
    title: 'Режим: ритмика',
    draw(c) {
      const { say } = art(c);
      c.fillStyle = '#0c1020';
      c.fillRect(20, 38, 240, 26);
      c.fillStyle = '#ffd166';
      c.fillRect(120, 38, 40, 26);
      c.fillStyle = '#fff';
      for (const x of [70, 210]) {
        c.beginPath();
        c.arc(x, 51, 8, 0, 7);
        c.fill();
      }
      say('→', 95, 51, 16);
      say('←', 185, 51, 16);
      say('♪', 140, 18, 24, '#ffd166');
      say('жми, когда сошлись', 140, 85, 13, '#8b93b8');
    },
    text: () => [
      'Режим «Ритмика»: без вопросов или с ними, тогда на фигурах бывают замки 🔒.',
      'Метки летят к центру. Жми, когда они в подсвеченной зоне. Большая метка это удар, маленькая это середина между ударами.',
      'Мягкий режим: жми на любую метку. Фигура падает после трёх промахов подряд, их видно под полосой.',
      `Хардкор: только удары песни, промах роняет фигуру сразу. Зато очки за попадания ×${RHYTHM_MODES.hard.score}.`,
      `«Точно» даёт вдвое больше очков, чем «Хорошо». С комбо ${LAYERS} в песню вступают новые инструменты.`,
      'Попал в такт стрелкой: удерживай её, и фигура поедет дальше. На вопрос можно отвечать без ритма.',
      'Жмёшь в такт, а пишет «Мимо»? Настройки, «Звук», «Настроить на слух».',
    ],
  },
  {
    group: 'Режимы',
    title: 'Режим: битва с боссом',
    draw(c) {
      const { many, say } = art(c);
      many(
        [
          [8, 3],
          [9, 3],
          [10, 3],
          [9, 2],
        ],
        COLORS[2],
      );
      const sprite = el('canvas');
      drawBossSprite(sprite, 'clown', 900);
      c.imageSmoothingEnabled = false;
      c.drawImage(sprite, 8, 2, 106, 95);
      drawSpin(c, 'cake', 190, 26, 50, 0.12);
      say('↑', 236, 50, 30, '#ffd166');
    },
    text: () => [
      'На здоровье босса стоят засечки. Дошло до засечки: он пару секунд готовится, сбоку видно к чему, а потом вешает пакость.',
      'Изредка босс кидает предмет, красный столбец показывает куда. Его можно отбить фигурой, как именно, на следующей странице.',
      'Урон наносят ряды, цветные взрывы, комбо, T-spin и точные отбивания. В отдельном бою сувениров нет.',
      `В БОСС РАШ одна жизнь на всех ${BOSS_ORDER.length} боссов. За каждую пару побед получаешь по заряду каждого сувенира. Заряды копятся.`,
      `Весь бой снизу лезет мусор: чем сильнее босс и выше сложность, тем чаще. Держишь фигуру дольше ${secondsShort(BOSS_JUNK.stallMs)} секунд, и он лезет вдвое быстрее.`,
      `Когда остаётся ${percent(SECOND_PHASE_HEALTH_SHARE)}% здоровья, начинается вторая фаза со своим правилом поля. На половине здоровья босс злится, и мусор лезет быстрее.`,
      'Кто что умеет, записано в «Бестиарии»: он в меню и на паузе. Вторая фаза появится там, когда встретишь её в бою.',
      'Сложность и вопросы выбираются перед боем. Чем сложнее, тем больше засечек.',
    ],
  },
  {
    group: 'Режимы',
    title: 'Легендарные боссы',
    text: () => [
      'Нижний ряд на экране битвы. Выбери одного или легендарный БОСС РАШ: все шесть подряд с одной жизнью, Сингулярность последней.',
      'У каждого своё правило поля, оно и особые клавиши написаны справа во время боя. Сложности, вопросов и сувениров здесь нет.',
      'Стрелки означают стороны, потому что фигуры прилетают с разных краёв. По полёту стрелка ускоряет, навстречу поворачивает. Поворот всегда есть на своих клавишах.',
      'Засечки на здоровье показывают, когда начнётся следующая фаза: правило поля станет другим.',
      'Заставку пропускает пробел.',
    ],
  },
  {
    group: 'Режимы',
    title: 'Как отбивать предметы',
    draw(c) {
      const { many, say } = art(c);
      // слева, по центру, справа: куда смотрит стрелка и где должна быть фигура
      const marks: [x: number, side: number, cells: number[][]][] = [
        [
          40,
          -1,
          [
            [3, 1],
            [3, 2],
            [3, 3],
            [2, 3],
          ],
        ],
        [
          140,
          0,
          [
            [5, 3],
            [6, 3],
            [7, 3],
            [8, 3],
          ],
        ],
        [
          240,
          1,
          [
            [10, 1],
            [10, 2],
            [10, 3],
            [11, 3],
          ],
        ],
      ];
      for (const [x, side, cells] of marks) {
        many(cells, COLORS[2]);
        drawSpin(c, 'ball', x, 42, 34, 0.1);
        drawParryMark(c, x, 42, side, 15);
        say(['влево', 'любой', 'вправо'][side + 1], x, 91, 12);
      }
    },
    text: () => [
      'Стрелка над предметом показывает, где сейчас босс и куда надо отправить предмет.',
      'Стрелка влево: поставь фигуру справа от предмета, и он улетит влево.',
      'Стрелка вправо: фигура должна быть слева от предмета.',
      'Стрелка вверх: босс по центру, отбивай любой стороной.',
      'Отбивать можно только ниже пунктирной черты, выше предмет пролетает сквозь фигуру. Босс ходит, поэтому стрелка может поменяться на лету.',
      'Отбил не в ту сторону: поле цело, но босс урона не получит.',
    ],
  },
  {
    group: 'Режимы',
    title: 'Сложность',
    text: () => [
      'Выбирается в «Вопросах», перед битвой с боссом и перед забегом. Решает, с какой скорости падают фигуры и как быстро они разгоняются.',
      'Ещё от неё зависят здоровье и броски боссов, а в забеге сердца, мусор снизу и очки.',
    ],
    rows: () =>
      Object.values(DIFFICULTIES).map(d => <Row key={d.name} of={d} name={d.name} text={describeSpeed(d)} />),
  },
  {
    group: 'Рогалик',
    title: 'Рогалик: забег',
    draw(c) {
      const { say } = art(c);
      (['prism', 'dynamite', 'cat'] as const).forEach((name, i) => {
        c.fillStyle = i === 1 ? '#ffd23f' : '#3a5580';
        c.fillRect(38 + i * 72, 8, 60, 84);
        c.fillStyle = '#182440';
        c.fillRect(42 + i * 72, 12, 52, 76);
        c.imageSmoothingEnabled = false;
        c.drawImage(icon(name), 52 + i * 72, 26, 32, 32);
        say(String(i + 1), 68 + i * 72, 76, 14);
      });
    },
    text: () => [
      `${RUN_FLOORS} этажей. На каждом комната, викторина, дверь на выбор и босс.`,
      'Поле переносится из комнаты в комнату и очищается только после босса.',
      'Завалило: теряешь сердце, и верх поля сгорает. Сердца кончились, и забег окончен.',
      'Не нравятся причмочки: смени все за ресурсы. Чем выше этаж, тем это дороже.',
    ],
  },
  {
    group: 'Рогалик',
    title: 'Рогалик: комнаты и двери',
    text: () => [
      'За первую комнату этажа дают причмочку на выбор, потом викторина и две двери.',
      'За первой дверью обычная комната с наградой. За второй бывает лавка, UPGRADER или сундук: там боя нет.',
      `UPGRADER: поставь причмочки, сувениры или ресурсы и выбери цель. Чем дороже ставка, тем больше зелёный сектор на круге, но не больше ${percent(UPGRADER.maxChance)}%. Стрелка встала не на зелёное: ставка сгорела. Запусков за визит: ${UPGRADER.tries}.`,
      `Рычаг риска под кругом меняет шанс и награду. ${Object.values(RISKS)
        .map(({ name, text }) => `«${name}»: ${text[0].toLowerCase()}${text.slice(1)}`)
        .join('. ')}.`,
      `Награда за дверью: ${Object.values(DOOR_REWARDS)
        .map(r => `${r.name} (${r.text.toLowerCase()})`)
        .join(' или ')}.`,
      `Проклятие из сундука держится до конца этажа: ${Object.values(FLOOR_CURSES).join('; ')}.`,
      'Цели ниже для первого этажа, дальше они растут. На «Кошмаре» и в «Подъёме» цели свои, помягче.',
    ],
    rows: () => Object.values(ROOMS).map(r => <Row key={r.name} of={r} name={r.name} text={r.text(1)} />),
  },
  {
    group: 'Рогалик',
    title: 'Рогалик: сборка',
    text: () => [
      'Причмочки копятся: одну и ту же можно взять несколько раз.',
      `Редкие причмочки меняют правила, с собой не больше ${RELIC_LIMIT}. Трофей даёт каждый побеждённый босс.`,
      'Лучше всего работают причмочки одной сборки:',
    ],
    rows: () => BUILDS.map(build => build && <BuildRow key={build} build={build} />),
  },
  {
    group: 'Рогалик',
    title: 'Рогалик: кот и ярость',
    draw(c) {
      const { many } = art(c);
      c.imageSmoothingEnabled = false;
      c.drawImage(icon('cat'), 48, 20, 40, 40);
      many(
        [
          [2, 3],
          [3, 3],
          [4, 3],
          [2, 4],
          [4, 4],
        ],
        COLORS[0],
      );
      c.drawImage(icon('fish'), 100, 28, 28, 28);
      c.drawImage(icon('flame'), 184, 18, 64, 64);
    },
    text: () => [
      `Кот гуляет по блокам и иногда скидывает верхний. Дай ему рыбу (${keysOf('fish')}), и он съест самый мешающий.`,
      'Кот приходит сувениром. Рыбу дают за собранные ряды.',
      `Ярость копится от рядов и взрывов. Полная шкала (${keysOf('fury')}) даёт ${plural(FURY.blasts, 'взрыв', 'взрыва', 'взрывов')} на ${seconds(FURY.durationMs)}: столько следующих фигур взорвутся. Не успел, остаток сгорит.`,
      'Со второго этажа попадаются живые фигуры: лёд скользит до стены, песок осыпается в щели, лава прожигает блок под собой.',
    ],
  },
  {
    group: 'Рогалик',
    title: 'Рогалик: лавка и пакости',
    text: () => [
      `В лавке платишь любыми ресурсами. На первом этаже причмочка стоит ${SHOP_PRICES.card}, редкая ${SHOP_PRICES.relic}, легендарная ${SHOP_PRICES.legendary}, сердце ${SHOP_PRICES.heart}. Чем выше этаж, тем дороже.`,
      `Со второго этажа в комнатах случаются пакости. За ${seconds(PRANK_TIMING.warningMs)} над полем появляется предупреждение. Ещё их прячет подарок Гада.`,
    ],
    rows: () => Object.values(PRANKS).map(p => <Row key={p.name} of={p} name={p.name} text={p.text} />),
  },
  {
    group: 'Рогалик',
    title: 'Рогалик: сувениры',
    text: () => [
      `Предметы крафта и кот в забеге это сувениры. На старте выбери один из ${REWARD_CHOICE.souvenirs} предложенных. В стартовом наборе ${START_SOUVENIRS.map(id => SOUVENIRS[id].name.toLowerCase()).join(', ')}.`,
      'За каждого второго босса выбираешь ещё один. Сувенир остаётся до конца забега.',
      `Ресурсов здесь меньше, чем в других режимах: ряд даёт ${decimal(runIncome(RESOURCE_INCOME.perRow))}, остаток копится. Трать с умом.`,
    ],
    rows: () => toolRows(keys(TOOLS).filter(tool => TOOLS[tool].runOnly)),
  },
  {
    group: 'Рогалик',
    title: 'Подъём',
    text: () => [
      'Тот же рогалик, но сложнее, и между забегами копятся осколки. Их дают комнаты, боссы и победа, а при проигрыше они остаются.',
      'В мастерской осколки меняются на покупки навсегда: сердце, запас, четвёртая карта.',
      `Победа открывает следующую из ${CLIMB_STEPS.length} ступеней. Усложнения складываются: на пятой действуют все первые пять.`,
      'Чем выше ступень, тем больше осколков.',
    ],
    rows: () =>
      CLIMB_STEPS.map((s, i) => (
        <Row key={s.name} of={{ icon: 'flag' }} name={`${i + 1}. ${s.name}`} text={s.text} />
      )),
  },
  {
    group: 'Рогалик',
    title: 'Достижения',
    text: () => [
      `За ${Object.keys(ACHIEVEMENTS).length} достижений открываются новые причмочки. Список лежит в меню, кнопка «Достижения».`,
      'Многие можно получить в любом режиме, например за комбо или T-spin.',
    ],
    rows: () =>
      Object.values(ACHIEVEMENTS).map(a => (
        <Row key={a.name} of={cardOf(a.opens)} name={a.name} text={a.text} />
      )),
  },
];
