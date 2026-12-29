/** игра: поле, панели вокруг и всё, что появляется поверх поля */
import { run } from '../../../domain/state/state';
import { isBossFight } from '../../../domain/rules/boss';
import { useGameState } from '../hooks/use-game-state';
import { BeatBar, isOnHit } from '../panels/beat-bar';
import { BossHealth, BossKit, BossSprite, Curses } from '../panels/boss';
import { GameOverlay } from '../panels/game-overlay';
import { Hotbar } from '../panels/hotbar';
import { AimHint, BonusPop, Judge, LockBadge, MistakeToast, PrankBadge } from '../panels/messages';
import { QuizPanel } from '../panels/quiz';
import { FuryPanel, RunBuild, RunPanel } from '../panels/run';
import { ScorePanel, StreakPanel } from '../panels/score';
import { uiState } from '../state';

// В отличие от других экранов, на странице всегда: цикл и эффекты рисуют на его холстах и меряют их место.
export function GameScreen() {
  const isOpen = useGameState(() => uiState.screen === 'game');
  const isRun = useGameState(() => run.active);
  const isFight = useGameState(isBossFight);
  return (
    <section className="game" id="gameScreen" data-shake hidden={!isOpen}>
      <div className="stage">
        {isFight && <BossHealth />}
        <aside className="side">
          <div className="panel">
            <h2>Hold</h2>
            <canvas id="holdc" width={240} height={192} role="img" aria-label="Отложенная фигура" />
          </div>
          <StreakPanel />
          {isRun && <RunPanel />}
          {isRun && <FuryPanel />}
          {isFight && <Curses />}
        </aside>
        <Well />
        <aside className="side">
          <div className="panel">
            <h2>Дальше</h2>
            <canvas id="next" width={240} height={720} role="img" aria-label="Следующие пять фигур" />
          </div>
          <ScorePanel />
        </aside>
        {isRun && <RunBuild />}
        {isFight && <BossKit />}
      </div>
      <BeatBar />
      <Hotbar />
    </section>
  );
}

// поле и всё, что появляется поверх него
const Well = () => (
  <div className="well">
    <BossSprite />
    <Board />
    <div id="glow" aria-hidden="true" hidden />
    <LockBadge />
    <PrankBadge />
    <Judge />
    <MistakeToast />
    <BonusPop />
    <AimHint />
    <QuizPanel />
    <GameOverlay />
  </div>
);

// рисует canvas/field/board, клики киркой слушает input/pointer
function Board() {
  const isHit = useGameState(isOnHit);
  return (
    <canvas
      id="board"
      className={isHit ? 'onbeat' : undefined}
      width={600}
      height={1200}
      role="img"
      aria-label="Игровое поле"
    />
  );
}
