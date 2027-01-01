/** бой с легендарным боссом: поле, правило фазы, пауза, итоги; заставки поверх всей страницы */
import { useRef } from 'react';
import type { Legend } from '../../../domain/arena/legend';
import { legend, run } from '../../../domain/state/state';
import { runFloors } from '../../../domain/rules/run-floors';
import { LEGEND_ORDER } from '../../../domain/mechanics/legends/legend-list';
import { skipLegendIntro } from '../../../domain/mechanics/legends/legend-control';
import { startLegend } from '../../../domain/mechanics/legends/legend-match';
import { openBattle, openMenu, togglePause } from '../../../domain/mechanics/match/match';
import { arenaScene } from '../../effects/legends/arena-scene';
import { drawCutscene } from '../../effects/legends/cutscene';
import { useGameState } from '../hooks/use-game-state';
import { useFrame } from '../hooks/use-paint';
import { arenaKeyNames } from '../legends/arena-codes';
import { ArenaCanvas, Health, Queue } from '../legends/arena';
import { Hotbar } from '../panels/hotbar';
import { Messages } from '../panels/messages';
import { FuryPanel, Hearts } from '../panels/run';
import { PowerHelp } from '../legends/power-help';

const arena = () => arenaScene()!;

export function LegendScreen() {
  const isOpen = useGameState(() => legend.battle !== null);
  const isRun = useGameState(() => legend.isRun);
  if (!isOpen) return null;
  return (
    <section className={isRun ? 'legend-screen run' : 'legend-screen'} id="legendScreen">
      <div className="legend-main">
        <Health of={arena} />
        {isRun && <Messages />}
        <div className="boss-stage">
          <ArenaCanvas of={arena} />
          <Queue of={arena} />
        </div>
      </div>
      <div className="legend-aside">
        <Rules />
      </div>
      {isRun && <Hotbar />}
      <PhaseCard />
      <Cutscene />
      <LegendOverlay />
    </section>
  );
}

function Rules() {
  useGameState(() => legend.key); // следующий босс в БОСС РАШ
  const phase = useGameState(() => legend.battle?.phase ?? 0);
  const round = useGameState(() => legend.round);
  if (!legend.logic) return null;
  const { rule, help } = legend.logic.phases[phase];
  return (
    <aside className="legend-rules panel">
      {legend.isRush && (
        <p id="legendRound">
          БОСС РАШ: {round + 1} из {LEGEND_ORDER.length}
        </p>
      )}
      {legend.isRun && (
        <div id="legendRun">
          <p>
            Этаж {run.floor} из {runFloors()}
          </p>
          <Hearts id="legendLives" />
        </div>
      )}
      {legend.isRun && (
        <div id="legendFury">
          <FuryPanel />
        </div>
      )}
      <h2>Что происходит</h2>
      <p>{rule}</p>
      <p className="boss-help">{help}</p>
      <h2>Клавиши</h2>
      <PowerHelp legend={legend.logic} />
      <CommonKeys of={legend.logic} />
    </aside>
  );
}

const COMMON_KEYS = [
  ['rot', 'поворот'],
  ['ccw', 'поворот обратно'],
  ['drop', 'сброс'],
  ['hold', 'Hold'],
  ['pause', 'пауза'],
] as const;

function CommonKeys({ of }: { of: Legend }) {
  // клавишу могли сменить посреди боя, поэтому следим за названиями
  const names = useGameState(() => COMMON_KEYS.map(([action]) => arenaKeyNames(action, of)).join('\n'));
  return (
    <p className="legend-keys">
      {names.split('\n').map((name, i) => (
        <span key={COMMON_KEYS[i][0]}>
          <kbd>{name}</kbd> {COMMON_KEYS[i][1]}
        </span>
      ))}
    </p>
  );
}

// Название новой фазы пролетает поперёк экрана. Управление не забирает: босс в это время сам меняет облик
function PhaseCard() {
  const phase = useGameState(() => legend.battle?.phase ?? 0);
  const key = useGameState(() => legend.key);
  if (!phase || !key) return null;
  const { view } = arena();
  return (
    <div
      className="legend-phase"
      key={`${key}-${phase}`}
      data-phase={phase + 1}
      style={{ '--accent': view.accent } as React.CSSProperties}
      aria-hidden="true"
    >
      <b>{legend.logic!.phases[phase].name}</b>
    </div>
  );
}

function Cutscene() {
  const isShown = useGameState(() => ['intro', 'outro'].includes(legend.stage));
  const isIntro = useGameState(() => legend.stage === 'intro');
  const ref = useRef<HTMLCanvasElement>(null);
  useFrame(() => {
    if (ref.current) drawCutscene(ref.current);
  });
  if (!isShown) return null;
  return (
    <div className={isIntro ? 'cutscene intro' : 'cutscene'}>
      <canvas ref={ref} id="cutscene" aria-hidden="true" />
      {isIntro && (
        <button className="btn" id="skipIntro" type="button" onClick={skipLegendIntro}>
          Пропустить (пробел)
        </button>
      )}
    </div>
  );
}

function LegendOverlay() {
  const isPaused = useGameState(() => legend.isPaused);
  const isOver = useGameState(() => legend.stage === 'over');
  if (!legend.battle || !legend.logic || (!isPaused && !isOver)) return null;
  const { status, hp, moves } = legend.battle,
    isWon = status === 'won',
    { name } = legend.logic;
  if (isPaused)
    return (
      <Cover title="Пауза" tone="cover" button="Продолжить" onButton={togglePause}>
        {null}
      </Cover>
    );
  return (
    <Cover
      title={
        isWon ? (legend.isRush ? 'Легендарный БОСС РАШ пройден!' : `${name}: победа!`) : `${name}: поражение`
      }
      tone={isWon ? 'cover won' : 'cover dead'}
      button={isWon ? 'К выбору боссов' : legend.isRush ? 'С первого босса' : 'Ещё раз'}
      onButton={isWon ? openBattle : startLegend}
    >
      <dl id="result">
        <div>
          <dt>Фигур</dt>
          <dd>{moves}</dd>
        </div>
        {!isWon && (
          <div>
            <dt>У босса осталось</dt>
            <dd>{hp}</dd>
          </div>
        )}
        {legend.isRush && (
          <div>
            <dt>Побеждено боссов</dt>
            <dd>
              {legend.round + +isWon} из {LEGEND_ORDER.length}
            </dd>
          </div>
        )}
      </dl>
    </Cover>
  );
}

interface CoverProps {
  title: string;
  tone: string;
  button: string;
  onButton: () => void;
  children: React.ReactNode;
}

const Cover = ({ title, tone, button, onButton, children }: CoverProps) => (
  <div className={`legend-cover ${tone}`} id="legendOver">
    <div id="msg">{title}</div>
    {children}
    <button className="btn primary" id="legendNext" type="button" onClick={onButton}>
      {button}
    </button>
    {tone === 'cover won' ? (
      <button className="btn" id="legendAgain" type="button" onClick={startLegend}>
        Ещё раз
      </button>
    ) : (
      <button className="btn" id="legendLeave" type="button" onClick={legend.isRun ? openMenu : openBattle}>
        {legend.isRun ? 'В меню' : 'К выбору боссов'}
      </button>
    )}
  </div>
);
