/** что следует из режима и темы вопросов: вид, музыка, название */
import type { ModeKey, QuestionMode, ThemeKey, TopicChoice, TrackKey } from '../types';
import { MODES } from '../content/modes';
import { RANDOM_TOPIC, TOPICS } from '../content/topics';
import { boss, game, settings } from '../state/state';

export const isQuestionMode = (mode: ModeKey): mode is QuestionMode =>
  Object.hasOwn(settings.questions, mode);

// обычный тетрис: ничего, кроме фигур, рядов и уровней
export const isPure = () => !!MODES[game.mode].isPure;

export const isBossRush = () => game.mode === 'boss' && boss.mode === 'campaign';

export const usesResources = () => !isPure() && game.mode !== 'boss';

export const hasHotbar = () => usesResources() || isBossRush();

// с каким рекордом сравнивать счёт: без бонусов очков набирают меньше
export const recordOf = () => (isPure() ? 'classic' : 'common');
export const bestScore = () => game.best[recordOf()];

// что игрок выбрал для текущего режима; null: режим без вопросов или они выключены
export function chosenTopic(): TopicChoice | null {
  if (!isQuestionMode(game.mode)) return null;
  const { isOn, topic } = settings.questions[game.mode];
  return isOn ? topic : null;
}

export function modeTheme(topic: TopicChoice | null): ThemeKey {
  const { theme, themeWithQuestions } = MODES[game.mode];
  if (!topic) return theme;
  if (game.mode === 'quiz') return topic === 'random' ? RANDOM_TOPIC.theme : TOPICS[topic].theme;
  return themeWithQuestions ?? theme;
}

export const modeTrack = (topic: TopicChoice | null): TrackKey =>
  game.mode === 'quiz' && topic && topic !== 'random' ? TOPICS[topic].track : MODES[game.mode].track;

// подпись партии: «Природа», «Ритмика: Крафт», «Рогалик»
export function matchTitle() {
  const { name } = MODES[game.mode];
  if (!game.topic) return name;
  const topic = TOPICS[game.topic].name;
  return game.mode === 'quiz' ? topic : `${name}: ${topic}`;
}
