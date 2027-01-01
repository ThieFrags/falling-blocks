/** перед партией: тема и сложность в «Вопросах», режим ритма в «Ритмике», сложность в рогалике */
import { keys, plural } from '../../../domain/common/utils';
import { RUN_FLOORS } from '../../../domain/config/modes/rogue-floors';
import { RHYTHM_MODES } from '../../../domain/config/modes/rhythm-timing';
import { DIFFICULTIES } from '../../../domain/config/shared/difficulty-levels';
import { MODES } from '../../../domain/content/modes';
import { RANDOM_TOPIC, TOPICS, TOPIC_KEYS } from '../../../domain/content/topics';
import type { TopicChoice } from '../../../domain/types';
import { game, settings } from '../../../domain/state/state';
import { describeRun, describeSpeed } from '../../../domain/rules/difficulty';
import { bestScore } from '../../../domain/rules/mode';
import { openMenu, startGame } from '../../../domain/mechanics/match/match';
import { chooseTopic } from '../../../domain/mechanics/match/modes';
import { drawScene } from '../../canvas/scenery/scene';
import { el } from '../../common/dom';
import { Chips } from '../common/chips';
import { DifficultyPicker } from '../common/difficulty-picker';
import { InfoRow } from '../common/info-row';
import { Picture } from '../common/picture';
import { SceneCard } from '../common/scene-card';
import { useGameState } from '../hooks/use-game-state';
import { setQuizLevel, setRhythmMode, setRunLevel } from '../settings';

export function SetupScreen() {
  const mode = useGameState(() => game.mode);
  return (
    <section className="menu" id="setupScreen" data-shake>
      <h2 className="screen-title">{MODES[mode].name}</h2>
      {mode === 'classic' && <ClassicSetup />}
      {mode === 'quiz' && <QuizSetup />}
      {mode === 'rhythm' && <RhythmSetup />}
      {mode === 'rogue' && <RunSetup />}
      <div className="menu-actions">
        <button className="btn primary big" id="setupPlay" type="button" onClick={startGame}>
          Играть
        </button>
        <button className="btn" id="setupBack" type="button" onClick={openMenu}>
          Назад
        </button>
      </div>
    </section>
  );
}

// выбирать здесь нечего: скорость у «Классики» одна
function ClassicSetup() {
  const best = useGameState(bestScore);
  return (
    <div className="panel setup-about">
      <p>Только фигуры и ряды: ни вопросов, ни крафта, ни взрывов.</p>
      <p>{describeSpeed(DIFFICULTIES.normal)}</p>
      {best > 0 && <p>Рекорд: {best.toLocaleString('ru')}</p>}
    </div>
  );
}

function RunSetup() {
  const level = useGameState(() => settings.runLevel);
  const rules = DIFFICULTIES[level];
  return (
    <>
      <div className="panel setup-about">
        <p>
          {plural(RUN_FLOORS, 'этаж', 'этажа', 'этажей')}, на каждом босс. Поле переносится из комнаты в
          комнату.
        </p>
        <InfoRow picture={<Picture of={rules} />} name={rules.name} text={describeRun(rules)} />
      </div>
      <div className="options">
        <DifficultyPicker current={level} onPick={setRunLevel} />
      </div>
    </>
  );
}

function QuizSetup() {
  const level = useGameState(() => settings.quizLevel);
  return (
    <>
      <div className="scene-cards" id="topics" role="group" aria-label="Тема вопросов">
        {TOPIC_KEYS.map(key => (
          <TopicCard key={key} topic={key} />
        ))}
        <TopicCard topic="random" />
      </div>
      <div className="options">
        <DifficultyPicker current={level} onPick={setQuizLevel} />
      </div>
    </>
  );
}

function TopicCard({ topic }: { topic: TopicChoice }) {
  const isSelected = useGameState(() => settings.quizTopic === topic);
  const { name, info, music, theme } = topic === 'random' ? RANDOM_TOPIC : TOPICS[topic];
  return (
    <SceneCard
      data-topic={topic}
      name={name}
      info={info}
      note={topic === 'random' ? undefined : describeStars(TOPICS[topic].stars)}
      music={music}
      theme={theme}
      isSelected={isSelected}
      paint={topic === 'random' ? drawAllTopics : undefined}
      onClick={() => chooseTopic(topic)}
      title="Двойной клик: играть"
      onDoubleClick={startGame}
    />
  );
}

const describeStars = (stars: number) => '★'.repeat(stars) + '☆'.repeat(5 - stars);

// случайная тема: по полоске от каждого пейзажа
function drawAllTopics(view: HTMLCanvasElement) {
  const c = view.getContext('2d')!,
    scene = el('canvas'),
    width = view.width / TOPIC_KEYS.length;
  TOPIC_KEYS.forEach((key, i) => {
    drawScene(scene, view.width, view.height, TOPICS[key].theme);
    c.drawImage(scene, i * width, 0, width, view.height, i * width, 0, width, view.height);
  });
}

const RHYTHM_OPTIONS = keys(RHYTHM_MODES).map(key => [key, RHYTHM_MODES[key].name] as const);

function RhythmSetup() {
  const mode = useGameState(() => settings.rhythmMode);
  return (
    <div className="options">
      <fieldset className="chips" id="rhythmMode">
        <legend>Режим ритма</legend>
        <Chips
          id="rhythmModeList"
          name="rhythm-mode"
          options={RHYTHM_OPTIONS}
          current={mode}
          onPick={setRhythmMode}
        />
        <p id="rhythmModeText">{RHYTHM_MODES[mode].text}</p>
      </fieldset>
    </div>
  );
}
