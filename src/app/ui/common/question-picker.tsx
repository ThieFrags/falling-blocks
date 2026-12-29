/** включить вопросы и выбрать тему: «Ритмика» и битвы */
import type { QuestionMode } from '../../../domain/types';
import { RANDOM_TOPIC, TOPICS, TOPIC_KEYS } from '../../../domain/content/topics';
import { settings } from '../../../domain/state/state';
import { chooseTopic, switchQuestions } from '../../../domain/mechanics/match/modes';
import { useGameState } from '../hooks/use-game-state';
import { Chips } from './chips';

const SWITCH = [
  ['off', 'Без вопросов'],
  ['on', 'С вопросами'],
] as const;

const TOPIC_OPTIONS = [
  ...TOPIC_KEYS.map(key => [key, TOPICS[key].name] as const),
  ['random', RANDOM_TOPIC.name] as const,
];

// Без вопросов темы не видно, но место под неё остаётся: ничего не прыгает.
export function QuestionPicker({ mode }: { mode: QuestionMode }) {
  const isOn = useGameState(() => settings.questions[mode].isOn);
  const topic = useGameState(() => settings.questions[mode].topic);
  return (
    <fieldset className="chips" id="questions">
      <legend>Вопросы</legend>
      <Chips
        id="questionsList"
        name="questions"
        options={SWITCH}
        current={isOn ? 'on' : 'off'}
        onPick={key => switchQuestions(key === 'on')}
      />
      <div className={isOn ? 'topic-row' : 'topic-row off'}>
        <Chips id="topicList" name="topic" options={TOPIC_OPTIONS} current={topic} onPick={chooseTopic} />
      </div>
    </fieldset>
  );
}
