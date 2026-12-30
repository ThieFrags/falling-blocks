/** Холст боя, «Дальше», Hold и здоровье. */
import { useRef } from 'react';
import { SHAPES } from '../../src/domain/config/shared/piece-shapes';
import { quarterOf, turnMatrix } from '../../src/domain/arena/direction';
import type { QueuedPiece } from '../../src/domain/arena/piece-queue';
import { matrixCells } from '../../src/domain/arena/legend';
import { drawBlock } from '../../src/app/canvas/field/block';
import { useGameState } from '../../src/app/ui/hooks/use-game-state';
import { useFrame } from '../../src/app/ui/hooks/use-paint';
import { current, lab } from './arena-state';

const MAX_DENSITY = 2; // плотнее не видно, а рисовать вчетверо дольше
const FRAME_WEIGHT = 0.05; // насколько последний кадр меняет среднее

export function ArenaCanvas() {
  const ref = useRef<HTMLCanvasElement>(null);
  const boss = useGameState(() => lab.boss);
  const { width, height } = current().view.size;
  useFrame(() => {
    const canvas = ref.current!,
      density = Math.min(MAX_DENSITY, (canvas.clientWidth / width) * devicePixelRatio) || 1,
      w = Math.round(width * density),
      h = Math.round(height * density);
    if (canvas.width !== w || canvas.height !== h) Object.assign(canvas, { width: w, height: h });
    const c = canvas.getContext('2d')!,
      start = performance.now();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, w, h);
    c.setTransform(w / width, 0, 0, h / height, 0, 0);
    c.save();
    lab.scenery.draw(c, lab.battle);
    c.restore();
    lab.frameMs += (performance.now() - start - lab.frameMs) * FRAME_WEIGHT;
  });
  return (
    <canvas
      key={boss}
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
function matrixOf(piece: QueuedPiece, isHeld: boolean) {
  let m = SHAPES[piece.t];
  if (current().legend.launch || isHeld || piece.isDirHidden) return m;
  for (let i = 0; i < quarterOf(piece.dir); i++) m = turnMatrix(m);
  return m;
}

function Preview({ piece, isHeld = false }: { piece: QueuedPiece | null; isHeld?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useFrame(() => {
    const c = ref.current!.getContext('2d')!,
      { width, height } = PREVIEW;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, width, height);
    if (!piece) return;
    const cells = matrixCells(matrixOf(piece, isHeld)),
      xs = cells.map(([x]) => x),
      ys = cells.map(([, y]) => y),
      [left, top] = [Math.min(...xs), Math.min(...ys)],
      [wide, tall] = [Math.max(...xs) - left + 1, Math.max(...ys) - top + 1],
      cell = Math.floor(Math.min(PREVIEW.cell, width / wide, height / tall));
    c.translate((width - wide * cell) >> 1, (height - tall * cell) >> 1);
    for (const [x, y] of cells) drawBlock(c, x - left, y - top, piece.look, cell);
  });
  return (
    <span className="boss-preview">
      <canvas ref={ref} width={PREVIEW.width} height={PREVIEW.height} />
      {/* у Hold стрелки нет: сторону задаёт ход, а не фигура */}
      <b>{piece && !isHeld ? (piece.isDirHidden ? '?' : ARROWS[piece.dir]) : ''}</b>
    </span>
  );
}

export function Queue() {
  // «Дальше» логика меняет на месте: следим за номерами и сторонами
  useGameState(() =>
    [lab.battle.queue.held, ...lab.battle.queue.next]
      .map(p => (p ? `${p.id}${p.dir}${p.look}${p.isDirHidden}` : ''))
      .join(),
  );
  const { held, next } = lab.battle.queue;
  return (
    <aside className="boss-queue">
      <h3>Hold</h3>
      <Preview piece={held} isHeld />
      <h3>Дальше</h3>
      {next.map(piece => (
        <Preview key={piece.id} piece={piece} />
      ))}
    </aside>
  );
}

const RESULT = { play: '', won: 'Победа', lost: 'Поражение' };

export function Health() {
  const hp = useGameState(() => lab.battle.hp);
  const phase = useGameState(() => lab.battle.phase);
  const status = useGameState(() => lab.battle.status);
  const { legend, view } = current(),
    max = lab.battle.maxHp;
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
