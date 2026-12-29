/** какие мелодии есть в игре и где они звучат */
import type { ModeKey, TrackKey } from '../src/domain/types';
import { keys } from '../src/domain/common/utils';
import { BOSSES } from '../src/domain/content/bosses';
import { RUN_TRACKS } from '../src/domain/content/cards';
import { MODES } from '../src/domain/content/modes';
import { TOPICS } from '../src/domain/content/topics';
import { BOSS_TRACKS } from '../src/infrastructure/audio/music/boss-tracks';
import { TRACKS } from '../src/infrastructure/audio/music/tracks';

// Копия: пока мелодия играет, плеер стенда подменяет её запись в таблице, см. melody
export const GAME_TRACKS = { ...TRACKS, ...BOSS_TRACKS };

export const SONG_TRACK: TrackKey = 'rhythm'; // песня играет через Tone.js, а не из таблиц

interface TrackInfo {
  name: string;
  places: string; // где звучит
}

// музыку этих режимов решают тема, босс или этаж, а не запись в MODES
const VARIED_MODES: ModeKey[] = ['quiz', 'boss', 'rogue', 'climb'];

export const bossOf = (key: TrackKey) => keys(BOSSES).find(boss => BOSSES[boss].track === key) ?? null;

function infoOf(key: TrackKey): TrackInfo {
  const boss = bossOf(key);
  const modes = keys(MODES).filter(mode => !VARIED_MODES.includes(mode) && MODES[mode].track === key);
  const topics = keys(TOPICS).filter(topic => TOPICS[topic].track === key);
  // комнаты рогалика и «Подъёма»: музыка зависит от того, чей этаж
  const floors = keys(BOSSES).filter(owner => (RUN_TRACKS[BOSSES[owner].theme] ?? 'retro') === key);
  const names = [
    ...modes.map(mode => MODES[mode].name),
    ...topics.map(topic => TOPICS[topic].name),
    ...(boss ? [BOSSES[boss].name] : []),
  ];
  const places = [
    ...modes.map(mode => `режим «${MODES[mode].name}»`),
    ...topics.map(topic => `«Вопросы», тема «${TOPICS[topic].name}»`),
    ...(boss ? ['бой с боссом'] : []),
    ...(floors.length ? [`комнаты рогалика, этажи: ${floors.map(o => BOSSES[o].name).join(', ')}`] : []),
  ];
  if (!names.length && floors.length) names.push(`Рогалик: ${floors.map(o => BOSSES[o].name).join(', ')}`);
  return { name: names.join(', ') || key, places: places.join('; ') || 'в игре не звучит' };
}

const groups: [title: string, tracks: TrackKey[]][] = [
  ['Боссы', keys(BOSS_TRACKS)],
  ['Режимы и темы', [...keys(TRACKS), SONG_TRACK]],
];
export const TRACK_GROUPS = groups;

export const TRACK_INFO = Object.fromEntries(
  groups.flatMap(([, tracks]) => tracks.map(key => [key, infoOf(key)])),
) as Record<TrackKey, TrackInfo>;
