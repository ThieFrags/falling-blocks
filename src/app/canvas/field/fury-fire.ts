/** пиксельное пламя на шкале готовой ярости */

export const FURY_FIRE_WIDTH = 168;
export const FURY_FIRE_HEIGHT = 44;
const FLAME_BASE = FURY_FIRE_HEIGHT - 2;
const TONGUES = 13;
const EMBERS = 29;
const IGNITION_MS = 540;
const FLAME_LAYERS = [
  { color: '#b5240b', height: 1, width: 1.2, sway: 1 },
  { color: '#ff5b16', height: 0.88, width: 0.94, sway: 0.9 },
  { color: '#ffab28', height: 0.64, width: 0.72, sway: 0.72 },
  { color: '#fff2a1', height: 0.34, width: 0.48, sway: 0.5 },
];

export function drawFuryFire(c: CanvasRenderingContext2D, elapsedMs: number, still: boolean) {
  const time = elapsedMs / 1000;
  const ignition = Math.max(0, 1 - elapsedMs / IGNITION_MS);
  c.clearRect(0, 0, FURY_FIRE_WIDTH, FURY_FIRE_HEIGHT);

  // Языки качаются независимо. Горячая сердцевина поднимается вслед за оранжевым краем.
  const tongues = Array.from({ length: TONGUES }, (_, i) => {
    const phase = i * 2.4;
    const flow = (1 + Math.sin(time * (7.5 + (i % 3) * 2) + phase)) / 2;
    const surge = (1 + Math.sin(time * 13 - i * 0.84)) / 2;
    return {
      x: 7 + ((i + 0.5) * (FURY_FIRE_WIDTH - 14)) / TONGUES,
      height: Math.min(FLAME_BASE - 1, 13 + 19 * flow + 8 * surge + 10 * ignition),
      width: 6 + 4 * surge + 2 * ignition,
      sway: Math.sin(time * 8 + phase) * 8 + 4 * Math.sin(time * 4 - i),
    };
  });
  for (const layer of FLAME_LAYERS) {
    c.beginPath();
    for (const tongue of tongues) {
      const { x } = tongue;
      const y = FLAME_BASE;
      const tip = x + tongue.sway * layer.sway;
      const w = tongue.width * layer.width;
      const h = tongue.height * layer.height;
      c.moveTo(x - w, y);
      c.bezierCurveTo(x - w * 1.6, y - h * 0.42, tip - w * 0.24, y - h * 0.53, tip, y - h);
      c.bezierCurveTo(tip + w * 0.1, y - h * 0.63, x + w * 1.5, y - h * 0.27, x + w, y);
      c.closePath();
    }
    c.fillStyle = layer.color;
    c.fill();
  }

  if (still) return;
  for (let i = 0; i < EMBERS; i++) {
    const age = (time * (0.8 + (i % 6) * 0.19) + i * 0.619) % 1;
    const drift = ((i % 9) - 4) * age * (3 + ignition * 4);
    const x = Math.round(7 + ((i * 43) % (FURY_FIRE_WIDTH - 14)) + drift);
    const y = Math.round(FLAME_BASE - age * (28 + (i % 5) * 3 + ignition * 11));
    const size = i % 4 === 0 ? 2 : 1;
    c.globalAlpha = 1 - age * 0.83;
    c.fillStyle = age < 0.65 ? '#fff2a1' : '#ff6a21';
    c.fillRect(x, y, size, size + 1);
  }
  c.globalAlpha = 1;
}
