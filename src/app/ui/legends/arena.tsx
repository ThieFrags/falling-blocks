/** бой с легендарным боссом: холст, «Дальше», Hold и здоровье. Общее для игры и стенда боссов */
import { useRef } from 'react';
import { SHAPES } from '../../../domain/config/shared/piece-shapes';
import { quarterOf, turnMatrix } from '../../../domain/arena/direction';
import type { AnyBattle } from '../../../domain/arena/battle';
import type { QueuedPiece } from '../../../domain/arena/piece-queue';
import { type Legend, matrixCells } from '../../../domain/arena/legend';
import { drawBlock } from '../../canvas/field/block';
import type { Brush } from '../../canvas/pixi/brush';
import { paintCanvas } from '../../canvas/pixi/page-canvas';
import type { LegendScenery, LegendView } from '../../canvas/legends/legend-view';
import { cellLook } from '../../canvas/legends/arena-painter';
import type { SouvenirShow } from '../../canvas/legends/souvenir-show';
import { useGameState } from '../hooks/use-game-state';
import { useFrame } from '../hooks/use-paint';

export interface Arena {
  legend: Legend;
  view: LegendView;
  battle: AnyBattle;
  scenery: LegendScenery;
  show?: SouvenirShow; // только в игре: на стенде сувениров нет
}
// Бой сменяется, пока компонент на странице, поэтому каждый раз спрашиваем, какой он сейчас
interface ArenaProps {
  of: () => Arena;
  onPaint?: (ms: number) => void; // сколько рисовался кадр
}

const MAX_DENSITY = 2; // плотнее не видно, а рисовать вчетверо дольше

export function ArenaCanvas({ of, onPaint }: ArenaProps) {
  const ref = useRef<HTMLCanvasElement>(null);
  const key = useGameState(() => of().legend.key);
  const { width, height } = of().view.size;
  useFrame(() => {
    const canvas = ref.current!,
      density = Math.min(MAX_DENSITY, (canvas.clientWidth / width) * devicePixelRatio) || 1,
      w = Math.round(width * density),
      h = Math.round(height * density);
    if (canvas.width !== w || canvas.height !== h) Object.assign(canvas, { width: w, height: h });
    const start = performance.now(),
      { scenery, battle, show } = of();
    paintCanvas(canvas, c => {
      c.scale(w / width, h / height);
      scenery.draw(c, battle);
      show?.draw(c);
    });
    onPaint?.(performance.now() - start);
  });
  return (
    <canvas
      key={key}
      ref={ref}
      id="arena"
      aria-label="Поле боя"
      style={{ aspectRatio: `${width}/${height}`, '--ratio': width / height } as React.CSSProperties}
    />
  );
}

const ARROWS = { down: '↓', left: '←', up: '↑', right: '→' };
const PREVIEW = { width: 72, height: 46, cell: 18 };

// Как фигура влетит: с другой стороны она входит повёрнутой. Если босс выпускает её сам, она в обычном положении
function matrixOf(legend: Legend, piece: QueuedPiece, isHeld: boolean) {
  let m = SHAPES[piece.t];
  if (legend.launch || isHeld || piece.isDirHidden) return m;
  for (let i = 0; i < quarterOf(piece.dir); i++) m = turnMatrix(m);
  return m;
}

const JELLY = '#b6ffdc8c'; // желейная фигура просвечивает

// фигура по центру окошка
function drawPiece(c: Brush, legend: Legend, piece: QueuedPiece, isHeld: boolean) {
  const { width, height } = PREVIEW,
    cells = matrixCells(matrixOf(legend, piece, isHeld)),
    xs = cells.map(([x]) => x),
    ys = cells.map(([, y]) => y),
    [left, top] = [Math.min(...xs), Math.min(...ys)],
    [wide, tall] = [Math.max(...xs) - left + 1, Math.max(...ys) - top + 1],
    cell = Math.floor(Math.min(PREVIEW.cell, width / wide, height / tall));
  c.translate((width - wide * cell) >> 1, (height - tall * cell) >> 1);
  cells.forEach(([x, y], i) => drawBlock(c, x - left, y - top, cellLook(piece.look, i === piece.mark), cell));
  if (!piece.isJelly) return;
  c.fillStyle = JELLY;
  for (const [x, y] of cells) c.fillRect((x - left) * cell, (y - top) * cell, cell, cell);
}

interface PreviewProps {
  legend: Legend;
  piece: QueuedPiece | null;
  isHeld?: boolean;
}

function Preview({ legend, piece, isHeld = false }: PreviewProps) {
  const ref = useRef<HTMLCanvasElement>(null);
  useFrame(() => {
    paintCanvas(ref.current!, c => piece && drawPiece(c, legend, piece, isHeld));
  });
  return (
    <span className="boss-preview">
      <canvas ref={ref} width={PREVIEW.width} height={PREVIEW.height} />
      {/* у Hold стрелки нет: сторону задаёт ход, а не фигура */}
      <b>{piece && !isHeld ? (piece.isDirHidden ? '?' : ARROWS[piece.dir]) : ''}</b>
    </span>
  );
}

export function Queue({ of }: ArenaProps) {
  // «Дальше» логика меняет на месте: следим за номерами и сторонами
  useGameState(() =>
    [of().battle.queue.held, ...of().battle.queue.next]
      .map(p => (p ? `${p.id}${p.dir}${p.look}${p.isDirHidden}${p.mark}` : ''))
      .join(),
  );
  const { legend, battle } = of(),
    { held, next } = battle.queue;
  return (
    <aside className="boss-queue">
      <h3>Hold</h3>
      <Preview legend={legend} piece={held} isHeld />
      <h3>Дальше</h3>
      {next.map(piece => (
        <Preview key={piece.id} legend={legend} piece={piece} />
      ))}
    </aside>
  );
}

const RESULT = { play: '', won: 'Победа', lost: 'Поражение' };

export function Health({ of }: ArenaProps) {
  const hp = useGameState(() => of().battle.hp);
  const phase = useGameState(() => of().battle.phase);
  const status = useGameState(() => of().battle.status);
  const { legend, view, battle } = of(),
    max = battle.maxHp;
  return (
    <header className="boss-health" style={{ '--accent': view.accent } as React.CSSProperties}>
      <h1>{legend.name}</h1>
      <p id="phase">
        {RESULT[status] || `Фаза ${phase + 1} из ${legend.phases.length}: ${legend.phases[phase].name}`}
      </p>
      <div role="meter" aria-label="Здоровье" aria-valuenow={hp} aria-valuemin={0} aria-valuemax={max}>
        <i style={{ width: `${(hp / max) * 100}%` }} />
        {legend.phases.slice(1).map(p => (
          <u key={p.name} style={{ left: `${p.from * 100}%` }} />
        ))}
        <b>
          {hp} / {max}
        </b>
      </div>
    </header>
  );
}
