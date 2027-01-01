/** правила забега: рогалик и «Подъём» */
import { decimal, keys, percent, plural, seconds } from '../../../../domain/common/utils';
import { LEGEND_FLOORS, RANDOM_LEGENDS } from '../../../../domain/config/modes/rogue-floors';
import { FURY } from '../../../../domain/config/modes/rogue-fury';
import { RELIC_LIMIT, REWARD_CHOICE } from '../../../../domain/config/modes/rogue-rewards';
import { SHOP_PRICES } from '../../../../domain/config/modes/rogue-shop-prices';
import { UPGRADER } from '../../../../domain/config/modes/rogue-upgrader';
import { COLORS } from '../../../../domain/config/shared/piece-shapes';
import { RESOURCE_INCOME } from '../../../../domain/config/shared/resource-income';
import { TOOLS } from '../../../../domain/config/shared/tool-prices';
import {
  DOOR_REWARDS,
  FLOOR_CURSES,
  RELICS,
  ROOMS,
  SOUVENIRS,
  UPGRADES,
  runIncome,
} from '../../../../domain/content/cards';
import { FUSIONS } from '../../../../domain/content/fusions';
import { LEGEND_NAMES } from '../../../../domain/content/legends';
import { CLIMB_STEPS } from '../../../../domain/content/climb';
import { CLIMB_FLOORS, ROGUE_FLOORS } from '../../../../domain/rules/run-floors';
import { PRANKS } from '../../../../domain/content/pranks';
import { RISKS } from '../../../../domain/content/risks';
import { progress } from '../../../../domain/state/state';
import type { FusionId } from '../../../../domain/types';
import { icon } from '../../../canvas/sprites/icons';
import { keysOf } from '../../key-names';
import { ToolHelp } from '../tool-help';
import { Row, art } from './page';
import type { GuidePage } from './page';

// строки для сборок собираются из карточек, поэтому новые появятся здесь сами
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

function FusionRow({ id }: { id: FusionId }) {
  const { name, text, parts } = FUSIONS[id];
  if (!progress.fusions.includes(id))
    return <Row of={{ icon: 'lock' }} name="???" text="Этот сплав ты ещё не собирал" />;
  return (
    <Row of={FUSIONS[id]} name={name} text={`${parts.map(part => RELICS[part].name).join(' + ')}. ${text}`} />
  );
}

export const RUN_PAGES: GuidePage[] = [
  {
    title: 'Забег',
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
      `В рогалике ${plural(ROGUE_FLOORS, 'этаж', 'этажа', 'этажей')}, в «Подъёме» ${CLIMB_FLOORS}. До Короля Черепана на каждом две комнаты и босс. Поле переносится из комнаты в комнату и очищается после босса.`,
      'За первую комнату выбираешь причмочку, потом одну из двух дверей.',
      `За комнатой ждёт награда: ${Object.values(DOOR_REWARDS)
        .map(r => `${r.name} (${r.text.toLowerCase()})`)
        .join(' или ')}. За второй дверью бывают лавка, сундук или UPGRADER, там боя нет.`,
      'Завалило: теряешь сердце, и верх поля сгорает. Сердца кончились, и забег окончен.',
      `После Короля ждут легенды, комнат с боем там нет. В рогалике их ${LEGEND_FLOORS}: ${plural(RANDOM_LEGENDS, 'случайная', 'случайные', 'случайных')} и ${LEGEND_NAMES.singularity}. В «Подъёме» все, ${LEGEND_NAMES.singularity} тоже последняя. Потерял сердце: поле очищается целиком, а здоровье босса остаётся. Как там работают сувениры, написано на странице «Сборка на легендах».`,
      'Забег сохраняется в начале каждого этажа. Вышел посреди этажа: «Продолжить» вернёт к его началу.',
    ],
  },
  {
    title: 'Комнаты',
    text: () => [
      'Цели ниже для первого этажа, дальше они растут.',
      `Проклятие из сундука держится до конца этажа: ${Object.values(FLOOR_CURSES).join('; ').toLowerCase().replace('hold', 'Hold')}.`,
    ],
    rows: () => Object.values(ROOMS).map(r => <Row key={r.name} of={r} name={r.name} text={r.text(1)} />),
  },
  {
    title: 'Причмочки',
    text: () => [
      'Одну и ту же можно взять несколько раз: она станет сильнее. Не нравится выбор, смени его за ресурсы.',
      `Редкие причмочки меняют правила, с собой не больше ${RELIC_LIMIT}. Каждый босс оставляет трофей.`,
      'Новые открываются за достижения, список в меню.',
      'Лучше всего работают причмочки одной сборки:',
    ],
    rows: () => BUILDS.map(build => build && <BuildRow key={build} build={build} />),
  },
  {
    title: 'Крафт причмочек',
    text: () => [
      'Некоторые редкие причмочки сливаются в одну. Есть одна часть: на карточке второй написано «Сольётся с…», и попадается она чаще.',
      'Обе части у тебя: за босса среди редких лежит карточка «Сплав». Возьмёшь её, и новой редкой в этот раз не будет.',
      'Обе причмочки работают внутри как раньше, сплав добавляет своё и занимает одно место вместо двух.',
      'Разобрать сплав или поставить его в UPGRADER нельзя. Рецепт открывается здесь, когда соберёшь его в первый раз.',
    ],
    rows: () => keys(FUSIONS).map(id => <FusionRow key={id} id={id} />),
  },
  {
    title: 'Сувениры',
    text: () => [
      `Предметы крафта и кот в забеге это сувениры. На старте выбираешь один из ${REWARD_CHOICE.souvenirs}, потом ещё по одному за каждого второго босса.`,
      `Ресурсов меньше, чем в других режимах: ряд даёт ${decimal(runIncome(RESOURCE_INCOME.perRow))}. Трать с умом.`,
    ],
    rows: () => keys(TOOLS).map(tool => <ToolHelp key={tool} tool={tool} />),
  },
  {
    title: 'Прокачка сувениров',
    text: () => [
      'У каждого сувенира три своих причмочки: дешевле, сильнее и больше. Выпадают, только когда он у тебя есть.',
      'Одна карточка на выбор всегда про твой сувенир. А сувенир с босса сразу приходит с одной причмочкой.',
      'Проиграл сувенир в UPGRADER, и его причмочки спят, пока он не вернётся.',
    ],
    rows: () =>
      keys(SOUVENIRS).map(id => {
        const about = [...Object.values(UPGRADES), ...Object.values(RELICS)].filter(c => c.souvenir === id);
        const text = about.map(c => c.name).join(', ');
        return <Row key={id} of={SOUVENIRS[id]} name={SOUVENIRS[id].name} text={text} />;
      }),
  },
  {
    title: 'Сборка на легендах',
    text: () => [
      'Сувениры и причмочки идут в бой с легендой вместе с тобой. Ход на сувенир не тратится.',
      'Блоки на поле двигают и ломают только сувениры. Цветной взрыв и радуга бьют босса, а сами блоки остаются и тускнеют: второй раз они не ударят.',
      `Ярость считает фигуры, а не время: ${plural(FURY.blasts, 'следующая фигура бьёт', 'следующие фигуры бьют', 'следующих фигур бьют')} вдвое сильнее.`,
      'Комбо это ходы подряд, в которые боссу досталось.',
      'Кирка бьёт сразу в ближайший блок на пути фигуры, целиться не нужно. Часы отматывают и поле, и здоровье босса, но не дальше начала фазы.',
      'Если босс сам занял клавишу ярости или кота, они переезжают, новая клавиша написана на кнопке. За победу над легендой один из сувениров прокачаешь даром.',
    ],
  },
  {
    title: 'Кот, ярость и живые фигуры',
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
      `Кот гуляет по блокам и иногда скидывает верхний. Рыбу дают за ряды. Покорми его (${keysOf('fish')}), и он съест самый мешающий блок.`,
      `Ярость копится от рядов и взрывов. Полная шкала (${keysOf('fury')}): ${plural(FURY.blasts, 'следующая фигура взорвётся', 'следующие фигуры взорвутся', 'следующих фигур взорвутся')}, если успеть за ${seconds(FURY.durationMs)}.`,
      'Со второго этажа попадаются живые фигуры: лёд скользит до стены, песок осыпается в щели, лава прожигает блок под собой.',
    ],
  },
  {
    title: 'Лавка, UPGRADER и пакости',
    text: () => [
      `В лавке платишь любыми ресурсами. На первом этаже причмочка стоит ${SHOP_PRICES.card}, редкая ${SHOP_PRICES.relic}, легендарная ${SHOP_PRICES.legendary}, сердце ${SHOP_PRICES.heart}. Выше дороже.`,
      `UPGRADER: поставь свои вещи и выбери цель. Чем дороже ставка, тем больше шанс, но не выше ${percent(UPGRADER.maxChance)}%. Стрелка встала не на зелёное, и ставка сгорела.`,
      `Рычаг риска: ${Object.values(RISKS)
        .map(({ name, text }) => `«${name}»: ${text[0].toLowerCase()}${text.slice(1)}`)
        .join('. ')}.`,
      'Со второго этажа в комнатах случаются пакости, о них предупреждают заранее:',
    ],
    rows: () => Object.values(PRANKS).map(p => <Row key={p.name} of={p} name={p.name} text={p.text} />),
  },
];

export const CLIMB_PAGE: GuidePage = {
  title: 'Подъём',
  text: () => [
    `Тот же рогалик, но сложнее и длиннее: ${plural(CLIMB_FLOORS, 'этаж', 'этажа', 'этажей')}, на них все обычные боссы и все легенды.`,
    'Между забегами копятся осколки. Их дают комнаты, боссы и победа, при проигрыше они остаются.',
    'В мастерской осколки меняются на покупки навсегда.',
    `Победа открывает следующую из ${CLIMB_STEPS.length} ступеней. Усложнения складываются: на пятой действуют все первые пять. На легендах из боевых усложнений работают только «Толстые шкуры».`,
    'Дальше правила забега, они те же, что в рогалике.',
  ],
  rows: () =>
    CLIMB_STEPS.map((s, i) => (
      <Row key={s.name} of={{ icon: 'flag' }} name={`${i + 1}. ${s.name}`} text={s.text} />
    )),
};
