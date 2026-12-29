/** волна из ведра */
import type { Show } from '../../canvas/field/fx';
import { random } from '../../common/dom';
import { speaker } from '../../common/speaker';
import { boardRect } from '../../canvas/field/canvas';
import { addBit, drawExplosions, drawTitle, shakeScreen, startShow } from './shows';

const TSUNAMI_MS = 2300;

// ведро воды: волна высотой в экран проходит слева направо и заливает пустоты
export function tsunamiShow(fillHoles: () => void) {
  const dur = TSUNAMI_MS,
    end = innerWidth * 1.9 + 200;
  startShow(
    'tsunami',
    dur,
    (dur * (boardRect().right + 100)) / end,
    () => {
      shakeScreen(500, 10);
      fillHoles();
    },
    { end },
  );
  shakeScreen(1500, 2);
  speaker.water(dur);
}

export function drawTsunami(
  c: CanvasRenderingContext2D,
  e: Show<'tsunami'>,
  W: number,
  H: number,
  dt: number,
) {
  const t = e.t,
    r = boardRect(),
    px = Math.max(6, Math.round(W / 130)), // волна собрана из крупных пикселей
    front = -100 + (t / e.dur) * e.data.end,
    top = H * 0.92;
  const snap = (v: number) => Math.round(v / px) * px;
  c.fillStyle = `rgba(2,16,34,${0.16 * Math.min(1, t / 250) * Math.min(1, (e.dur - t) / 400)})`;
  c.fillRect(0, 0, W, H);
  for (let x = 0; x < W; x += px) {
    const d = front - x;
    if (d < 0) continue;
    // профиль: крутой гребень у фронта, дальше вода спадает к хвосту
    const rise = Math.min(1, d / (W * 0.09)),
      tail = Math.max(0, 1 - d / (W * 0.95));
    const h =
      top * (0.35 + 0.65 * Math.exp(-d / (W * 0.22))) * Math.sqrt(rise) * Math.min(1, tail * 1.6) +
      Math.sin(x / 46 + t / 130) * px * 1.5;
    if (h <= px) continue;
    const y = snap(H - h);
    c.globalAlpha = x > r.left && x < r.right ? 0.5 : 0.86; // сквозь волну видно поле
    c.fillStyle = '#0d4f8f';
    c.fillRect(x, y, px, H - y);
    c.fillStyle = '#1c7cc4';
    c.fillRect(x, y, px, snap(h * 0.42));
    c.fillStyle = '#48b4e6';
    c.fillRect(x, y, px, snap(h * 0.16));
    // блики внутри воды
    c.fillStyle = '#9fe3fa';
    if ((x / px + Math.floor(t / 90)) % 9 < 3)
      c.fillRect(x, snap(y + h * 0.3 + Math.sin(x / 70) * 20), px, px);
    c.globalAlpha = 1;
    // пена на гребне
    c.fillStyle = '#f2fdff';
    c.fillRect(x, y - px, px, px * (d < W * 0.16 ? 3 : 1));
  }
  // гребень загибается вперёд: синяя дуга с пеной по внешнему краю
  const crest = H - top * 0.8,
    R = H * 0.1,
    cx = front - W * 0.08,
    cy = crest + R;
  for (let i = 0; i <= 40; i++) {
    const a = -Math.PI * 0.62 + (i / 40) * Math.PI * 0.95,
      thick = Math.round(6 * (1 - i / 48));
    for (let k = 0; k < thick; k++) {
      c.fillStyle = k === 0 ? '#f2fdff' : k < 3 ? '#48b4e6' : '#1c7cc4';
      c.fillRect(snap(cx + Math.cos(a) * (R * 1.25 - k * px)), snap(cy + Math.sin(a) * (R - k * px)), px, px);
    }
  }
  // брызги летят впереди волны
  e.timer += dt;
  while (e.timer > 12) {
    e.timer -= 12;
    if (front < W * 1.1)
      addBit(e, front + random(-40, 30), crest + random(0, H * 0.4), random(0.15, 0.7), random(-0.55, 0.05), {
        life: random(400, 900),
        r: random(px * 0.7, px * 2),
        color: Math.random() < 0.6 ? '#f2fdff' : '#7fd4f5',
        g: 0.0015,
      });
  }
  drawExplosions(c, e, dt);
  drawTitle(c, 'ЦУНАМИ!', W, Math.max(80, boardRect().top + H * 0.14), t, '#bff0ff');
}
