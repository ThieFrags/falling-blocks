/** счёт и серия */
import type { CSSProperties } from 'react';
import { game, quiz, rhythm, run } from '../../../domain/state/state';
import { bestScore, isPure } from '../../../domain/rules/mode';
import { isRhythm } from '../../../domain/rules/rhythm';
import { useGameState } from '../hooks/use-game-state';

export function ScorePanel() {
  const score = useGameState(() => game.score);
  const lines = useGameState(() => game.lines);
  const level = useGameState(() => game.level);
  const best = useGameState(() => Math.max(bestScore(), game.score));
  return (
    <dl className="panel stats">
      <BigNumber id="score" name="Счёт" value={score} />
      <div>
        <dt>Линии</dt>
        <dd id="lines">{lines}</dd>
      </div>
      <div>
        <dt>Уровень</dt>
        <dd id="level">{level}</dd>
      </div>
      <BigNumber id="best" name="Рекорд" value={best} />
    </dl>
  );
}

// размер шрифта зависит от длины числа, см. styles/game
function BigNumber({ id, name, value }: { id: string; name: string; value: number }) {
  const text = value.toLocaleString('ru');
  return (
    <div className="main">
      <dt>{name}</dt>
      <dd id={id} style={{ '--len': text.length } as CSSProperties}>
        {text}
      </dd>
    </div>
  );
}

// пять ступенек серии: на третьей замедление, на пятой лазер
const PIPS = ['', '', '⏳', '', '⚡'];

// серия верных ответов, а в ритме без вопросов серия точных нажатий; в забеге её место занимает этаж, а в классике считать нечего
export function StreakPanel() {
  const isHidden = useGameState(() => run.active || isPure());
  const hasQuiz = useGameState(() => quiz.enabled);
  const isCombo = useGameState(() => isRhythm() && !quiz.enabled);
  const streak = useGameState(() => quiz.streak);
  const text = useGameState(streakText);
  if (isHidden) return null;
  return (
    <div className="panel stat" id="streakPanel">
      <h2 id="streakName">{isCombo ? 'Комбо' : 'Серия'}</h2>
      <b id="streak">{text}</b>
      {hasQuiz && (
        <div id="pips" aria-hidden="true">
          {PIPS.map((sign, i) => (
            <i key={i} className={i < streak ? 'on' : undefined}>
              {sign}
            </i>
          ))}
        </div>
      )}
    </div>
  );
}

function streakText() {
  if (!quiz.enabled) return isRhythm() ? '×' + rhythm.combo : '—';
  return quiz.streak + (quiz.slowLeft ? ' ⏳' + Math.ceil(quiz.slowLeft / 1000) : '');
}
