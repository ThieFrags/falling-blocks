/** Холст боя, «Дальше», Hold и здоровье. */
import { useRef } from 'react';
import { SHAPES } from '../../src/domain/config/shared/piece-shapes';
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
const PREVIEW = 18; // клетка в «Дальше»

function Preview({ piece, isHeld = false }: { piece: QueuedPiece | null; isHeld?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useFrame(() => {
    const c = ref.current!.getContext('2d')!;
    c.clearRect(0, 0, 4 * PREVIEW, 2 * PREVIEW);
    if (!piece) return;
    const cells = matrixCells(SHAPES[piece.t]),
      top = Math.min(...cells.map(([, y]) => y));
    for (const [x, y] of cells) drawBlock(c, x, y - top, piece.look, PREVIEW);
  });
  return (
    <span className="boss-preview">
      <canvas ref={ref} width={4 * PREVIEW} height={2 * PREVIEW} />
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
