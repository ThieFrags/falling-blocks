/** уровень звука, осциллограмма и предупреждение о перегрузке */
import { useRef } from 'react';
import { useGameState } from '../../src/app/ui/hooks/use-game-state';
import { useFrame } from '../../src/app/ui/hooks/use-paint';
import { dbText, meter, resetPeak, toDb, wave } from '../meter';
import type { Brush } from '../../src/app/canvas/pixi/brush';
import { paintCanvas } from '../../src/app/canvas/pixi/page-canvas';

const FROM_DB = -48,
  TO_DB = 9; // край полосы: у самых громких наложений бывает и выше 0 дБ
const placeOf = (db: number) => `${Math.max(0, Math.min(100, ((db - FROM_DB) / (TO_DB - FROM_DB)) * 100))}%`;

const WIDTH = 600,
  HEIGHT = 56,
  TOP = 1.6; // уровень у края рисунка; 1 это 0 дБ

// форма звука
function drawWave(c: Brush) {
  const y = (v: number) => (HEIGHT / 2) * (1 - v / TOP);
  c.fillStyle = '#c4203a66'; // выше и ниже этих полос звук приглушает ограничитель
  c.fillRect(0, 0, WIDTH, y(1));
  c.fillRect(0, y(-1), WIDTH, HEIGHT);
  c.fillStyle = '#ffb52e';
  const part = wave.length / WIDTH;
  for (let x = 0; x < WIDTH; x++) {
    const piece = wave.subarray(Math.floor(x * part), Math.floor((x + 1) * part));
    const top = y(Math.max(...piece)),
      bottom = y(Math.min(...piece));
    c.fillRect(x, top, 1, Math.max(1, bottom - top));
  }
}

export function MeterPanel() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const level = useRef<HTMLElement>(null);
  const peak = useGameState(() => dbText(meter.peak));
  const peakAt = useGameState(() => meter.peakAt);
  const isOver = useGameState(() => meter.peak >= 1);

  useFrame(() => {
    level.current!.style.width = placeOf(toDb(meter.level));
    level.current!.classList.toggle('over', meter.level >= 1);
    paintCanvas(canvas.current!, drawWave);
  });

  return (
    <div className="lab-meter" id="meter">
      <canvas ref={canvas} width={WIDTH} height={HEIGHT} aria-label="Форма звука" />
      <div className="lab-level" style={{ '--zero': placeOf(0) } as React.CSSProperties}>
        <i ref={level} />
      </div>
      <p>
        Самый громкий: <b id="peak">{peak}</b>
        {isOver && (
          <strong id="overload" role="alert">
            Громче предела: ограничитель приглушит
          </strong>
        )}
        {peakAt && <small>{peakAt}</small>}
        <button className="btn small" type="button" id="peakReset" onClick={resetPeak}>
          Сбросить
        </button>
      </p>
    </div>
  );
}
