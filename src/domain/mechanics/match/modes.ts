/** выбор режима и темы вопросов: применить, сохранить, прочитать сохранённое */
import type { ModeKey, QuestionMode, TopicChoice, TopicKey } from '../../types';
import { randomInt } from '../../common/random';
import { MODES } from '../../content/modes';
import { TOPICS, TOPIC_KEYS } from '../../content/topics';
import { emit } from '../../events/events';
import { sound } from '../../ports/ports';
import { load, save } from '../../ports/saves';
import { game, quiz, settings } from '../../state/state';
import { chosenTopic, isQuestionMode, modeTheme, modeTrack } from '../../rules/mode';
import { rhythmLoad } from '../rhythm';

// «none»: вопросы выключены
const SAVED_AS = { quiz: 'quiz-topic', rhythm: 'rhythm-quiz', boss: 'boss-quiz' } as const;

// До версии 3.3 режим и тема были одним «паком»
const OLD_PACKS: Record<string, { mode: ModeKey; topic?: TopicKey }> = {
  nature46: { mode: 'quiz', topic: 'nature' },
  nature7: { mode: 'quiz', topic: 'nature' },
  craft: { mode: 'quiz', topic: 'craft' },
  hard: { mode: 'quiz', topic: 'hard' },
  rhythmq: { mode: 'rhythm', topic: 'nature' },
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

function changeQuestions(change: { isOn?: boolean; topic?: TopicChoice }) {
  if (!isQuestionMode(game.mode)) return;
  const questions = Object.assign(settings.questions[game.mode], change);
  save(SAVED_AS[game.mode], questions.isOn ? questions.topic : 'none');
  if (game.mode !== 'boss') applyScene(chosenTopic()); // в битве вид и музыка от босса
}

export const chooseTopic = (topic: TopicChoice) => changeQuestions({ topic });
export const switchQuestions = (isOn: boolean) => changeQuestions({ isOn });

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

function loadQuestions(mode: QuestionMode, saved: string | null) {
  const questions = settings.questions[mode];
  const topic = saved && (OLD_TOPICS[saved] ?? saved);
  if (saved === 'none' && mode !== 'quiz') questions.isOn = false;
  else if (topic && isTopicChoice(topic)) Object.assign(questions, { isOn: true, topic });
}

export function loadMode() {
  const saved = load('mode'),
    pack = load('pack') ?? '';
  const old = OLD_PACKS[pack] ?? { mode: pack };
  if (!saved && old.topic) loadQuestions(old.mode as QuestionMode, old.topic);
  for (const mode of ['quiz', 'rhythm', 'boss'] as const) loadQuestions(mode, load(SAVED_AS[mode]));
  const mode = saved ?? old.mode;
  selectMode(isModeKey(mode) ? mode : game.mode);
}
