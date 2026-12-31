/** что следует из режима и темы вопросов: вид, музыка, название */
import type { ThemeKey, TopicChoice, TrackKey } from '../types';
import { MODES } from '../content/modes';
import { RANDOM_TOPIC, TOPICS } from '../content/topics';
import { boss, game, settings } from '../state/state';

// обычный тетрис: ничего, кроме фигур, рядов и уровней
export const isPure = () => !!MODES[game.mode].isPure;

export const isBossRush = () => game.mode === 'boss' && boss.mode === 'campaign';

export const usesResources = () => !isPure() && game.mode !== 'boss';

export const hasHotbar = () => usesResources() || isBossRush();

// с каким рекордом сравнивать счёт: без бонусов очков набирают меньше
export const recordOf = () => (isPure() ? 'classic' : 'common');
export const bestScore = () => game.best[recordOf()];

// какую тему выбрал игрок; null: режим без вопросов
export const chosenTopic = (): TopicChoice | null => (game.mode === 'quiz' ? settings.quizTopic : null);

export function modeTheme(topic: TopicChoice | null): ThemeKey {
  if (!topic) return MODES[game.mode].theme;
  return topic === 'random' ? RANDOM_TOPIC.theme : TOPICS[topic].theme;
}

export const modeTrack = (topic: TopicChoice | null): TrackKey =>
  topic && topic !== 'random' ? TOPICS[topic].track : MODES[game.mode].track;

// подпись партии: «Природа», «Рогалик»
export const matchTitle = () => (game.topic ? TOPICS[game.topic].name : MODES[game.mode].name);
