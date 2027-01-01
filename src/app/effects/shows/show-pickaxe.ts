/** удары киркой */
import type { Show } from '../../canvas/field/fx';
import { pickaxeReach } from '../../../domain/rules/perks';
import { game } from '../../../domain/state/state';
import { random, reducedMotion } from '../../common/dom';
import { speaker } from '../../common/speaker';
import { hexOf } from '../../canvas/field/block';
import { boardRect } from '../../canvas/field/canvas';
import { icon } from '../../canvas/sprites/icons';
import { addBit, drawExplosions, shakeScreen, startShow } from './shows';
import type { Brush } from '../../canvas/pixi/brush';

// кирка: три удара в центр прицела, на третьем блоки разлетаются
const PICKAXE_MS = 1150;
export const PICKAXE_HITS = [190, 430, 670]; // моменты ударов, мс

export function pickaxeShow(cellX: number, cellY: number, breakBlocks: () => void) {
  const r = boardRect(),
    s = r.width / 10,
    x = r.left + (cellX + 0.5) * s,
    y = r.top + (cellY + 0.5) * s,
    color = hexOf(game.grid[cellY][cellX]);
  const cracks = Array.from({ length: 9 }, (_, i) => {
    // ломаная от центра блока наружу
    const a = (i / 9) * 6.29 + random(-0.3, 0.3);
    return [0.18, 0.34, 0.5].map(d => [
      Math.cos(a + random(-0.4, 0.4)) * d * s,
      Math.sin(a + random(-0.4, 0.4)) * d * s,
    ]);
  });
  const sprite = icon('pickaxe', 'l');
  startShow(
    'pickaxe',
    PICKAXE_MS,
    PICKAXE_HITS[2],
    e => {
      for (let i = 0; i < (reducedMotion() ? 8 : 46); i++) {
        const a = random(0, 6.29),
          v = random(0.1, 0.6);
        addBit(e, x, y, Math.cos(a) * v, Math.sin(a) * v - 0.25, {
          life: random(400, 900),
          r: random(0.12, 0.42) * s,
          color,
          g: 0.0018,
        });
      }
      shakeScreen(320, 8);
      breakBlocks();
    },
    { x, y, s, cracks, sprite, struck: 0 },
  );
  speaker.pickaxe(PICKAXE_HITS);
}

export function drawPickaxe(c: Brush, e: Show<'pickaxe'>, W: number, H: number, dt: number) {
  const { x, y, s, cracks, sprite } = e.data,
    t = e.t;
  // всё вокруг темнеет, выбранная область остаётся на свету
  const reach = pickaxeReach(),
    lit = Math.hypot(reach.x + 0.5, reach.y + 0.5);
  const light = c.createRadialGradient(x, y, s * lit, x, y, s * 6);
  light.addColorStop(0, 'transparent');
  light.addColorStop(1, `rgba(0,0,0,${0.34 * Math.min(1, t / 120) * Math.min(1, (e.dur - t) / 250)})`);
  c.fillStyle = light;
  c.fillRect(0, 0, W, H);
  // искры в момент каждого удара
  while (e.data.struck < 3 && t >= PICKAXE_HITS[e.data.struck]) {
    e.data.struck++;
    for (let i = 0; i < 14; i++)
      addBit(e, x - s * 0.3, y - s * 0.3, random(-0.45, 0.2), random(-0.5, 0.1), {
        life: random(200, 450),
        r: random(3, 7),
        color: Math.random() < 0.5 ? '#fff' : '#ffd166',
      });
    if (e.data.struck < 3) shakeScreen(140, 3);
  }
  if (!e.done) {
    c.strokeStyle = '#000c';
    c.lineWidth = Math.max(2, s * 0.08);
    for (const line of cracks.slice(0, e.data.struck * 4)) {
      c.beginPath();
      c.moveTo(x, y);
      for (const [dx, dy] of line) c.lineTo(x + dx, y + dy);
      c.stroke();
    }
  }
  drawExplosions(c, e, dt);
  // замах медленный, удар резкий: угол от −70° до 0° к моменту удара
  const next = PICKAXE_HITS.find(h => h > t),
    prev = PICKAXE_HITS.filter(h => h <= t).pop() ?? 0;
  let angle = 0;
  if (next) {
    const k = (t - prev) / (next - prev);
    angle = k < 0.6 ? -70 * Math.sin((k / 0.6) * (Math.PI / 2)) : -70 * (1 - ((k - 0.6) / 0.4) ** 2);
  } else angle = -40 * Math.min(1, (t - prev) / 300);
  const size = s * 5;
  c.save();
  c.globalAlpha = next ? 1 : Math.max(0, 1 - (t - prev) / 350);
  c.imageSmoothingEnabled = false;
  c.translate(x - size * 0.8, y + size * 0.32); // рукоять слева снизу, при ударе остриё попадает в блок
  c.rotate((angle * Math.PI) / 180);
  c.drawImage(sprite, -size * 0.12, -size * 0.88, size, size);
  c.restore();
}
