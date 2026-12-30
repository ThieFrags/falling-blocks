/** все звуки игры с понятными названиями */
import type { BossKey, ThrowKind, VoiceMood } from '../src/domain/types';
import { keys } from '../src/domain/common/utils';
import { BOSSES, THROWABLES } from '../src/domain/content/bosses';
import { boss } from '../src/domain/state/state';
import { PICKAXE_HITS } from '../src/app/effects/shows/show-pickaxe';
import { TSUNAMI_MS } from '../src/app/effects/shows/show-tsunami';
import { BOSS_VOICES, ITEM_SOUNDS } from '../src/infrastructure/audio/music/boss-tracks';
import { gameSpeaker } from '../src/infrastructure/audio/speaker';
import { openAudio } from './player';
import { lab } from './state';
import { VARIANTS } from './variants';

type CueName = Parameters<typeof gameSpeaker.play>[0];
export type SoundId =
  | CueName
  | `rows-${1 | 2 | 3 | 4}`
  | 'pickaxe'
  | 'water'
  | 'calibration'
  | `voice-${BossKey}-${VoiceMood}`
  | `item-${ThrowKind}`
  | `mix-${string}`;

interface Sound {
  id: SoundId;
  name: string;
  play: () => void;
}

interface SoundGroup {
  title: string;
  sounds: Sound[];
}

const FIELD = 'Поле',
  TOOLS = 'Предметы игрока и большие эффекты',
  MATCH = 'Партия',
  MENU = 'Меню, пакости и кот';

// Звук, которого здесь нет, не даст собрать проект: на стенде должно быть всё.
const CUES: Record<CueName, [group: string, name: string]> = {
  thud: [FIELD, 'Сброс фигуры'],
  boom: [TOOLS, 'Большой взрыв'],
  magnet: [TOOLS, 'Магнит'],
  cart: [TOOLS, 'Вагонетка'],
  rewind: [TOOLS, 'Часы назад'],
  laserCharge: [TOOLS, 'Лазер: зарядка'],
  laserHit: [TOOLS, 'Лазер: удар'],
  rainbow: [TOOLS, 'Радуга'],
  deflect: [MATCH, 'Отбивание'],
  fury: [MATCH, 'Ярость накопилась'],
  win: [MATCH, 'Победа'],
  tick: [MATCH, 'UPGRADER: щелчок стрелки'],
  lose: [MATCH, 'UPGRADER: не повезло'],
  doom: [MATCH, 'Проигрыш'],
  click: [MENU, 'Щелчок меню'],
  pick: [MENU, 'Выбор сделан'],
  prank: [MENU, 'Пакость на подходе'],
  hiss: [MENU, 'Кот шипит'],
  purr: [MENU, 'Кот доволен'],
};

const cuesOf = (group: string): Sound[] =>
  keys(CUES)
    .filter(cue => CUES[cue][0] === group)
    .map(cue => ({ id: cue, name: CUES[cue][1], play: () => gameSpeaker.play(cue) }));

// голос зависит от того, кто сейчас дерётся: на миг подставляем нужного босса
function playVoice(key: BossKey, mood: VoiceMood) {
  const { key: fighting } = boss;
  boss.key = key;
  gameSpeaker.voice(mood);
  boss.key = fighting;
}

const MOODS: Record<VoiceMood, string> = {
  windup: 'Замах',
  throw: 'Бросок',
  hurt: 'Боль',
  laugh: 'Смех',
};

// щелчки настройки на слух долгие: второе нажатие их обрывает
let clicks: ReturnType<typeof gameSpeaker.calibrate> = null;
function toggleCalibration() {
  if (clicks) {
    clicks.cancel();
    clicks = null;
    return;
  }
  clicks = gameSpeaker.calibrate(
    () => {},
    () => (clicks = null),
  );
}

const SINGLE_GROUPS: SoundGroup[] = [
  {
    title: FIELD,
    sounds: [
      ...cuesOf(FIELD),
      ...([1, 2, 3, 4] as const).map(rows => ({
        id: `rows-${rows}` as const,
        name: rows === 1 ? 'Убран 1 ряд' : `Убрано ${rows} ряда`,
        play: () => gameSpeaker.blast(rows),
      })),
    ],
  },
  {
    title: TOOLS,
    sounds: [
      ...cuesOf(TOOLS),
      { id: 'pickaxe', name: 'Кирка', play: () => gameSpeaker.pickaxe(PICKAXE_HITS) },
      { id: 'water', name: 'Ведро воды', play: () => gameSpeaker.water(TSUNAMI_MS) },
    ],
  },
  { title: MATCH, sounds: cuesOf(MATCH) },
  {
    title: MENU,
    sounds: [
      ...cuesOf(MENU),
      { id: 'calibration', name: 'Настройка на слух (вкл/выкл)', play: toggleCalibration },
    ],
  },
  {
    title: 'Предметы боссов',
    sounds: keys(THROWABLES).map(kind => ({
      id: `item-${kind}` as const,
      name: THROWABLES[kind].name + (ITEM_SOUNDS[kind] ? '' : ' (как сброс)'),
      play: () => gameSpeaker.item(kind),
    })),
  },
];

export const VOICES = keys(BOSS_VOICES).map(key => ({
  title: BOSSES[key].name,
  sounds: keys(MOODS).map(mood => ({
    id: `voice-${key}-${mood}` as const,
    name: MOODS[mood],
    play: () => playVoice(key, mood),
  })),
}));

// звуки, которые в игре совпадают по времени: кнопками так быстро не нажать
const MIXES: [id: string, name: string, parts: SoundId[]][] = [
  ['drop', 'Сброс + 1 ряд', ['thud', 'rows-1']],
  ['tetris', 'Сброс + 4 ряда', ['thud', 'rows-4']],
  ['salvo', 'Залп лазера', ['rows-4', 'laserHit']],
  ['dynamite', 'Взрыв + 4 ряда', ['boom', 'rows-4']],
  ['victory', 'Босс повержен', ['boom', 'win']],
  ['hit', 'Сброс + 4 ряда + боль Гранита', ['thud', 'rows-4', 'voice-golem-hurt']],
];

const single = [...SINGLE_GROUPS, ...VOICES].flatMap(group => group.sounds);
const playNow = (id: SoundId) => {
  const variant = lab.useVariant && VARIANTS.sounds[id];
  (variant || single.find(sound => sound.id === id)!.play)();
};

export const SOUND_GROUPS: SoundGroup[] = [
  ...SINGLE_GROUPS,
  {
    title: 'Вместе, как в игре',
    sounds: MIXES.map(([id, name, parts]) => ({ id: `mix-${id}`, name, play: () => parts.forEach(playNow) })),
  },
];

export const soundName = (id: SoundId) => {
  const voice = VOICES.find(({ sounds }) => sounds.some(sound => sound.id === id));
  const name = [...SOUND_GROUPS, ...VOICES].flatMap(g => g.sounds).find(sound => sound.id === id)!.name;
  return voice ? `${voice.title}: ${name.toLowerCase()}` : name;
};

export function playSound({ id, play }: Sound) {
  openAudio();
  Object.assign(lab, { sound: id, soundAt: performance.now() });
  if (id in VARIANTS.sounds) playNow(id);
  else play();
}
