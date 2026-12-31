/** выбор режима и темы вопросов: применить, сохранить, прочитать сохранённое */
import type { ModeKey, TopicChoice, TopicKey } from '../../types';
import { randomInt } from '../../common/random';
import { MODES } from '../../content/modes';
import { TOPICS, TOPIC_KEYS } from '../../content/topics';
import { emit } from '../../events/events';
import { sound } from '../../ports/ports';
import { load, save } from '../../ports/saves';
import { game, quiz, settings } from '../../state/state';
import { chosenTopic, modeTheme, modeTrack } from '../../rules/mode';
import { rhythmLoad } from '../rhythm';

// До версии 3.3 режим и тема были одним «паком»
const OLD_PACKS: Record<string, { mode: ModeKey; topic?: TopicKey }> = {
  nature46: { mode: 'quiz', topic: 'nature' },
  nature7: { mode: 'quiz', topic: 'nature' },
  craft: { mode: 'quiz', topic: 'craft' },
  hard: { mode: 'quiz', topic: 'hard' },
  rhythmq: { mode: 'rhythm' }, // с вопросами: теперь они только в своём режиме
};
// две прежние «Природы» теперь одна тема
const OLD_TOPICS: Record<string, TopicKey> = { nature46: 'nature', nature7: 'nature' };

const isModeKey = (key: string): key is ModeKey => Object.hasOwn(MODES, key);
const isTopicChoice = (key: string): key is TopicChoice => key === 'random' || Object.hasOwn(TOPICS, key);

function applyScene(topic: TopicChoice | null) {
  sound.setTrack(modeTrack(topic));
  game.theme = modeTheme(topic);
  emit('themeChanged');
}

export function selectMode(mode: ModeKey) {
  game.mode = mode;
  quiz.deck = [];
  if (mode === 'rhythm') rhythmLoad();
  save('mode', mode);
  applyScene(chosenTopic());
}

export function chooseTopic(topic: TopicChoice) {
  settings.quizTopic = topic;
  save('quiz-topic', topic);
  applyScene(chosenTopic());
}

// Тема новой партии. Колода остаётся, пока тема та же: вопросы не повторяются и после «Заново».
export function drawTopic() {
  const choice = chosenTopic();
  const topic = choice === 'random' ? TOPIC_KEYS[randomInt(0, TOPIC_KEYS.length - 1)] : choice;
  if (topic !== game.topic) quiz.deck = [];
  game.topic = topic;
  quiz.enabled = topic !== null;
  sound.setTrack(modeTrack(topic)); // музыка с начала
  if (game.mode === 'quiz') applyScene(topic); // случайная тема меняет вид
}

function loadTopic(saved: string | null) {
  const topic = saved && (OLD_TOPICS[saved] ?? saved);
  if (topic && isTopicChoice(topic)) settings.quizTopic = topic;
}

export function loadMode() {
  const saved = load('mode'),
    pack = load('pack') ?? '';
  const old = OLD_PACKS[pack] ?? { mode: pack };
  if (!saved && old.topic) loadTopic(old.topic);
  loadTopic(load('quiz-topic'));
  const mode = saved ?? old.mode;
  selectMode(isModeKey(mode) ? mode : game.mode);
}
