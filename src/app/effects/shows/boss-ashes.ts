/** гибель босса на видеокарте: он рассыпается на свои же пиксели, и они улетают со светом */
import { random, reducedMotion } from '../../common/dom';
import { spotSprite } from '../../canvas/field/particles';
import type { AshPixel } from '../../canvas/field/fx';
import type { Brush } from '../../canvas/pixi/brush';
import { graphics } from '../../canvas/pixi/page-canvas';

const SPREAD_MS = 420, // разлетается от середины к краям
  JITTER_MS = 160;
const LIGHT_EVERY = 5; // светится каждый пятый: вместе они не забеливают экран

// пиксели босса с его холста; x и y от середины, в пикселях спрайта
export function takeAshes(canvas: HTMLCanvasElement): AshPixel[] {
  if (!graphics.isOnGpu || reducedMotion()) return [];
  const { width, height } = canvas,
    { data } = canvas.getContext('2d')!.getImageData(0, 0, width, height),
    far = Math.hypot(width, height) / 2,
    ashes: AshPixel[] = [];
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 128) continue;
    const x = ((i / 4) % width) + 0.5 - width / 2,
      y = Math.floor(i / 4 / width) + 0.5 - height / 2,
      way = Math.atan2(y, x) + random(-0.5, 0.5),
      speed = random(0.015, 0.11);
    ashes.push({
      x,
      y,
      vx: Math.cos(way) * speed,
      vy: Math.sin(way) * speed - 0.018,
      swirl: random(-0.0022, 0.0022),
      delay: (Math.hypot(x, y) / far) * SPREAD_MS + random(0, JITTER_MS),
      life: random(650, 1250),
      rgb: `${data[i]},${data[i + 1]},${data[i + 2]}`,
    });
  }
  return ashes;
}

interface Place {
  x: number; // середина босса на экране
  y: number;
  scale: number; // точек экрана в пикселе спрайта
}

export function drawAshes(c: Brush, ashes: AshPixel[], ms: number, { x, y, scale }: Place) {
  if (!ashes.length) return;
  const placeOf = (ash: AshPixel) => {
    const t = Math.max(0, ms - ash.delay),
      k = t / ash.life,
      turn = ash.swirl * t;
    return {
      k,
      px: x + (ash.x + (ash.vx * Math.cos(turn) - ash.vy * Math.sin(turn)) * t) * scale,
      py: y + (ash.y + (ash.vx * Math.sin(turn) + ash.vy * Math.cos(turn)) * t) * scale,
    };
  };
  c.save();
  for (const ash of ashes) {
    const { k, px, py } = placeOf(ash);
    if (k >= 1) continue;
    const size = scale * (1.05 - 0.55 * k);
    c.globalAlpha = Math.min(1, (1 - k) * 1.8);
    c.fillStyle = `rgb(${ash.rgb})`;
    c.fillRect(px - size / 2, py - size / 2, size, size);
  }
  c.globalCompositeOperation = 'lighter';
  for (let i = 0; i < ashes.length; i += LIGHT_EVERY) {
    const { k, px, py } = placeOf(ashes[i]);
    if (k >= 1) continue;
    const r = scale * (1.5 + 2.5 * Math.sin(Math.PI * Math.min(1, k * 1.4)));
    c.globalAlpha = 0.4 * (1 - k);
    c.drawImage(spotSprite(ashes[i].rgb), px - r, py - r, r * 2, r * 2);
  }
  c.restore();
}
