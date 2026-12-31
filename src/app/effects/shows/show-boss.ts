/** выход и гибель босса */
import type { Boss } from '../../../domain/types';
import type { Show } from '../../canvas/field/fx';
import { BOSS_ORDER } from '../../../domain/content/bosses';
import { boss, run } from '../../../domain/state/state';
import { isHardBoss } from '../../../domain/rules/boss';
import { difficulty } from '../../../domain/rules/difficulty';
import { $, el, random, reducedMotion } from '../../common/dom';
import { DISPLAY_FONT } from '../../common/fonts';
import { speaker } from '../../common/speaker';
import { BOSS_H, BOSS_W, drawBossSprite } from '../../canvas/sprites/boss-sprites';
import { THEMES } from '../../canvas/scenery/themes';
import { addBit, drawExplosions, drawTitle, shakeScreen, showExplosion, startShow } from './shows';
import { drawAshes, takeAshes } from './boss-ashes';
import type { Brush } from '../../canvas/pixi/brush';

const INTRO_MS = 2500,
  LANDED_AT = 420, // босс упал сверху
  LINE_AT = 800, // появляется его реплика
  DEATH_MS = 3000,
  BLAST_AT = 1500; // последний, большой взрыв

// Выход и гибель босса. Только эти два шоу останавливают игру.
export function bossIntroShow(b: Boss) {
  const sprite = el('canvas'),
    round = run.active
      ? `ЭТАЖ ${run.floor}`
      : isHardBoss()
        ? difficulty().name.toUpperCase()
        : `РАУНД ${boss.round + 1} ИЗ ${BOSS_ORDER.length}`;
  startShow('bossIntro', INTRO_MS, 0, null, { sprite, b, round, look: boss.key! }, true);
}

export function drawBossIntro(c: Brush, e: Show<'bossIntro'>, W: number, H: number) {
  const { sprite, b, round, look } = e.data,
    t = e.t,
    fade = Math.min(1, t / 200) * Math.min(1, (e.dur - t) / 300),
    scale = Math.max(3, Math.floor(Math.min(W / 90, H / 110))),
    drop =
      t < LANDED_AT
        ? -H * 0.7 * (1 - t / LANDED_AT) ** 2
        : -Math.abs(Math.sin((t - LANDED_AT) / 95)) * 26 * Math.max(0, 1 - (t - LANDED_AT) / 500);
  c.fillStyle = `rgba(6,4,14,${0.86 * fade})`;
  c.fillRect(0, 0, W, H);
  // полосы за спиной босса
  c.globalAlpha = 0.16 * fade;
  c.fillStyle = THEMES[b.theme].accent;
  for (let i = -4; i < 14; i++) {
    const x = (((i * W) / 9 + t / 9) % (W * 1.5)) - W * 0.25;
    c.beginPath();
    c.moveTo(x, 0);
    c.lineTo(x + W / 18, 0);
    c.lineTo(x + W / 18 - H * 0.3, H);
    c.lineTo(x - H * 0.3, H);
    c.fill();
  }
  c.globalAlpha = fade;
  drawBossSprite(sprite, look, t);
  c.imageSmoothingEnabled = false;
  c.drawImage(
    sprite,
    Math.round(W / 2 - (BOSS_W * scale) / 2),
    Math.round(H * 0.44 - (BOSS_H * scale) / 2 + drop),
    BOSS_W * scale,
    BOSS_H * scale,
  );
  if (!e.data.landed && t > LANDED_AT) {
    e.data.landed = true;
    shakeScreen(350, 9);
    speaker.play('thud');
  }
  const below = H * 0.44 + (BOSS_H * scale) / 2;
  drawTitle(
    c,
    b.name.toUpperCase(),
    W,
    Math.min(H - 70, below + 46),
    Math.min(1000, Math.max(0, t - 450)),
    THEMES[b.theme].accent,
  );
  c.textAlign = 'center';
  c.fillStyle = '#ffffff';
  c.font = `600 20px ${DISPLAY_FONT}`;
  c.fillText(round, W / 2, Math.max(40, H * 0.44 - (BOSS_H * scale) / 2 - 26));
  if (t > LINE_AT) c.fillText('«' + b.line + '»', W / 2, Math.min(H - 24, below + 96));
  c.globalAlpha = 1;
}

export function bossDeathShow(next: () => void) {
  const rect = $('bossSprite').getBoundingClientRect();
  const show = startShow(
    'bossDeath',
    DEATH_MS,
    BLAST_AT,
    e => {
      const { x, y } = e.data;
      e.data.ashes = takeAshes($<HTMLCanvasElement>('bossSprite'));
      $('bossSprite').style.visibility = 'hidden';
      for (let i = 0; i < 90; i++) {
        const a = random(0, 6.29),
          v = random(0.2, 1.3);
        addBit(e, x, y, Math.cos(a) * v, Math.sin(a) * v - 0.3, {
          life: random(700, 1500),
          r: random(6, 20),
          color: `hsl(${random(0, 360)} 90% 62%)`,
          g: 0.0013,
        });
      }
      showExplosion(e, x, y, 6);
      shakeScreen(1200, 20);
      speaker.play('boom');
      speaker.play('win');
    },
    {
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
      w: rect.width,
      h: rect.height,
      ashes: [],
    },
    true,
  );
  show.onEnd = () => {
    $('bossSprite').style.visibility = '';
    next();
  };
  $('bossSprite').animate(
    Array.from({ length: 30 }, (_, i) => ({
      transform: `translate(${i % 2 ? 6 : -6}px,${(i % 3) * 3 - 3}px)`,
      filter: i % 4 < 2 ? 'brightness(3)' : 'none',
    })),
    { duration: BLAST_AT },
  );
}

export function drawBossDeath(c: Brush, e: Show<'bossDeath'>, W: number, H: number, dt: number) {
  const { x, y, w, h, ashes } = e.data;
  c.fillStyle = `rgba(6,4,14,${0.45 * Math.min(1, e.t / 300) * Math.min(1, (e.dur - e.t) / 400)})`;
  c.fillRect(0, 0, W, H);
  e.timer += dt;
  if (e.t < BLAST_AT - 50 && e.timer > 110) {
    e.timer = 0;
    showExplosion(e, x + random(-w / 2, w / 2), y + random(-h / 2, h / 2), random(0.6, 1.5));
    speaker.play('thud');
  }
  drawExplosions(c, e, dt);
  const after = e.t - e.hitAt;
  drawAshes(c, ashes, after, { x, y, scale: w / BOSS_W });
  if (after > 0 && after < 260 && !reducedMotion()) {
    c.fillStyle = `rgba(255,246,216,${0.9 * (1 - after / 260)})`;
    c.fillRect(0, 0, W, H);
  }
  if (after > 0) drawTitle(c, 'ПОВЕРЖЕН!', W, H * 0.45, Math.min(1000, after), '#ffd23f');
}
