/** панели забега: этаж, жизни, цель комнаты, ярость, сборка */
import { useRef } from 'react';
import { FURY } from '../../../domain/config/modes/rogue-fury';
import { FLOOR_CURSES } from '../../../domain/content/cards';
import { clamp, plural } from '../../../domain/common/utils';
import { legend, run } from '../../../domain/state/state';
import { difficulty } from '../../../domain/rules/difficulty';
import { cellsWhere } from '../../../domain/engine/board';
import { startLegendFury } from '../../../domain/mechanics/legends/souvenirs';
import { startFury } from '../../../domain/mechanics/tools/fury';
import { goalProgress, goalRows } from '../../../domain/mechanics/run/rooms';
import { dropFocus, reducedMotion } from '../../common/dom';
import { drawFuryFire, FURY_FIRE_HEIGHT, FURY_FIRE_WIDTH } from '../../canvas/field/fury-fire';
import { Bar } from '../common/bar';
import { BuildList } from '../common/build-list';
import { PixelIcon } from '../common/picture';
import { useGameState } from '../hooks/use-game-state';
import { paintCanvas } from '../../canvas/pixi/page-canvas';
import { useFrame } from '../hooks/use-paint';
import { capOf } from '../legends/arena-codes';

export function RunPanel() {
  const floor = useGameState(() => run.floor);
  const shards = useGameState(() => (run.climb ? run.shards : null));
  const curse = useGameState(() => run.curse);
  const isBoss = useGameState(() => run.phase === 'boss');
  const about = useGameState(() =>
    run.climb ? `Подъём, ступень ${run.step}` : 'Сложность: ' + difficulty().name,
  );
  return (
    <div className="panel" id="runPanel" title={about}>
      <h2 id="runFloor">Этаж {floor}</h2>
      <Hearts id="runLives" />
      {shards !== null && (
        <div id="runShards" title="Осколки за этот забег">
          <PixelIcon name="shard" />
          {shards}
        </div>
      )}
      {!isBoss && <Goal />}
      <p id="runCurse">{curse && FLOOR_CURSES[curse]}</p>
    </div>
  );
}

export function Hearts({ id }: { id: string }) {
  const lives = useGameState(() => run.lives);
  return (
    <div className="hearts" id={id} role="img" aria-label={`Жизней: ${lives}`}>
      {Array.from({ length: lives }, (_, i) => (
        <PixelIcon key={i} name="heart" />
      ))}
    </div>
  );
}

function Goal() {
  const name = useGameState(() => run.goal?.label);
  const value = useGameState(goalText);
  return (
    <div id="runGoalBox">
      <span id="runGoalName">{name}</span>
      <b id="runGoalValue">{value}</b>
      <div className="bar-line">
        <Bar id="runGoalBar" percent={() => clamp(goalProgress(), 0, 1) * 100} />
      </div>
    </div>
  );
}

function goalText() {
  const { goal, type } = run;
  if (!goal) return '';
  if (type === 'survive') return Math.ceil((goal.left ?? 0) / 1000) + ' с';
  if (type === 'dig') return 'ещё ' + cellsWhere(cell => cell === 'junk').length;
  if (type === 'combo') return `${goal.done} / ${goal.need}`;
  return `${Math.max(0, goalRows())} / ${goal.need}`;
}

export function FuryPanel() {
  const state = useGameState(() => {
    if (run.furyLeft > 0) return 'active';
    return run.fury >= FURY.full ? 'ready' : 'charging';
  });
  const text = useGameState(furyText);
  return (
    <button
      className={`panel ${state}`}
      id="furyPanel"
      type="button"
      onClick={() => {
        (legend.battle ? startLegendFury : startFury)();
        dropFocus();
      }}
    >
      {state === 'ready' && <FuryFire />}
      <span className="fury-name">{state === 'ready' ? 'Ярость готова' : 'Ярость'}</span>
      <b id="furyText">{text}</b>
      <span className="bar-line" aria-hidden="true">
        <Bar id="furyBar" percent={() => (run.fury / FURY.full) * 100} />
      </span>
    </button>
  );
}

const FIRE_FRAME_MS = 32;
const STILL_FIRE_MS = 700;

function FuryFire() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const timing = useRef({ startedAt: null as number | null, nextFrame: 0, still: false });
  useFrame(time => {
    const frame = timing.current;
    if (time < frame.nextFrame) return;
    frame.nextFrame = time + FIRE_FRAME_MS;
    const still = reducedMotion();
    if (still && frame.still) return;
    if (!canvas.current) return;
    frame.startedAt ??= time;
    frame.still = still;
    const elapsedMs = still ? STILL_FIRE_MS : time - frame.startedAt;
    paintCanvas(canvas.current, c => drawFuryFire(c, elapsedMs, still));
  });
  return (
    <canvas
      className="fury-flames"
      ref={canvas}
      width={FURY_FIRE_WIDTH}
      height={FURY_FIRE_HEIGHT}
      aria-hidden="true"
    />
  );
}

function furyText() {
  if (legend.battle && run.furyLeft > 0) return plural(run.furyBlasts, 'фигура', 'фигуры', 'фигур');
  if (run.furyLeft > 0)
    return `${plural(run.furyBlasts, 'взрыв', 'взрыва', 'взрывов')} · ${Math.ceil(run.furyLeft / 1000)} с`;
  if (run.fury >= FURY.full) return capOf('fury') || 'В бой!';
  return Math.round((run.fury / FURY.full) * 100) + '%';
}

// видна только на широком экране, см. styles/boss
export const RunBuild = () => (
  <aside className="panel" id="runBuild">
    <h2>Сборка</h2>
    <div id="runBuildList" className="build">
      <BuildList />
    </div>
  </aside>
);
