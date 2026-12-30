/** переход босса во вторую фазу и молния Вольта */
import type { BossKey, ToolKey } from '../../../domain/types';
import type { Show } from '../../canvas/field/fx';
import { fx } from '../../canvas/field/fx';
import { BOSSES } from '../../../domain/content/bosses';
import { game } from '../../../domain/state/state';
import { $, el, random, reducedMotion } from '../../common/dom';
import { DISPLAY_FONT, TEXT_FONT } from '../../common/fonts';
import { speaker } from '../../common/speaker';
import { BOSS_H, BOSS_W, drawBossSprite } from '../../canvas/sprites/boss-sprites';
import { THEMES } from '../../canvas/scenery/themes';
import { addBit, drawExplosions, shakeScreen, showExplosion, startShow, wrapText } from './shows';

const TURN_AT = 900, // босс дрожит, потом вспышка и новый облик
  SHORT_MS = 2300, // фазу уже видел: только имя
  READ_MS = 12000, // первая встреча: правило можно дочитать спокойно
  SKIP_AFTER_MS = 1300, // раньше не закрыть: фигуру роняли, а объяснение пролистнули бы
  OUT_MS = 220;

// Останавливает игру. Объяснение показываем один раз, потом оно в бестиарии
export function phaseShow(key: BossKey, isNew: boolean) {
  const e = startShow(
    'bossPhase',
    isNew ? READ_MS : SHORT_MS,
    TURN_AT,
    turn,
    { key, isNew, sprite: el('canvas') },
    true,
  );
  speaker.play('prank');
  if (!isNew) return;
  const skip = (event: Event) => {
    if (!fx.shows.includes(e)) return stop(); // партию бросили посреди заставки
    if (game.state !== 'play') return; // на паузе клавиши нужны окну
    if (e.t < SKIP_AFTER_MS || (event instanceof KeyboardEvent && (event.repeat || event.code === 'Escape')))
      return;
    event.preventDefault();
    event.stopPropagation(); // то же нажатие не должно уронить фигуру
    e.dur = Math.min(e.dur, e.t + OUT_MS);
    stop();
  };
  const stop = () => {
    removeEventListener('keydown', skip, true);
    removeEventListener('pointerdown', skip, true);
  };
  addEventListener('keydown', skip, true);
  addEventListener('pointerdown', skip, true);
  e.onEnd = stop;
}

function turn(e: Show<'bossPhase'>) {
  speaker.play('boom');
  speaker.voice('laugh');
  shakeScreen(600, 14);
  const { x, y } = bossPlace(innerWidth, innerHeight);
  showExplosion(e, x, y, 3.5);
  if (reducedMotion()) return;
  const color = THEMES[BOSSES[e.data.key].theme].accent;
  for (let i = 0; i < 60; i++) {
    const a = random(0, 6.29),
      v = random(0.2, 1.1);
    addBit(e, x, y, Math.cos(a) * v, Math.sin(a) * v - 0.2, {
      life: random(500, 1200),
      r: random(5, 14),
      color: i % 3 ? color : '#ff5046',
    });
  }
}

const bossPlace = (W: number, H: number) => ({ x: W / 2, y: H * 0.32 });

export function drawPhase(
  c: CanvasRenderingContext2D,
  e: Show<'bossPhase'>,
  W: number,
  H: number,
  dt: number,
) {
  const { key, isNew, sprite } = e.data,
    { name, theme, phase } = BOSSES[key],
    { t } = e,
    fade = Math.min(1, t / 160) * Math.min(1, Math.max(0, e.dur - t) / OUT_MS),
    isTurned = t > TURN_AT;
  c.fillStyle = `rgba(6,4,14,${0.88 * fade})`;
  c.fillRect(0, 0, W, H);
  const { x, y } = bossPlace(W, H),
    scale = Math.max(2, Math.floor(Math.min(W / 110, H / 150))) * (isTurned ? 1.25 : 1),
    calm = reducedMotion(),
    shake = isTurned || calm ? 0 : (t / TURN_AT) * 9,
    pulse = isTurned && !calm ? 1 + 0.03 * Math.sin(t / 110) : 1;
  c.globalAlpha = fade;
  if (isTurned) drawRays(c, x, y, Math.max(W, H), t, THEMES[theme].accent);
  drawBossSprite(sprite, key, isTurned ? t : t * 2, isTurned || Math.floor(t / 90) % 2 === 0);
  c.imageSmoothingEnabled = false;
  const w = BOSS_W * scale * pulse,
    h = BOSS_H * scale * pulse;
  c.drawImage(sprite, x - w / 2 + random(-shake, shake), y - h / 2 + random(-shake, shake), w, h);
  drawExplosions(c, e, dt);
  const flash = t - TURN_AT;
  if (flash > 0 && flash < 240 && !calm) {
    c.fillStyle = `rgba(255,246,216,${0.85 * (1 - flash / 240)})`;
    c.fillRect(0, 0, W, H);
  }
  c.globalAlpha = fade;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  if (isTurned && phase) {
    let line = y + h / 2 + 26;
    const write = (text: string, font: string, color: string, step: number) => {
      c.font = font;
      c.fillStyle = color;
      for (const part of wrapText(c, text, Math.min(620, W - 48))) {
        c.fillText(part, W / 2, line);
        line += step;
      }
    };
    write(`${name}: вторая фаза`, `600 ${Math.min(20, W / 34)}px ${TEXT_FONT}`, '#ffffffcc', 34);
    const big = Math.min(40, W / 18);
    write(phase.name.toUpperCase(), `700 ${big}px ${DISPLAY_FONT}`, THEMES[theme].accent, big * 1.35);
    if (isNew) {
      const size = Math.min(22, W / 30);
      line += 4;
      write(phase.rule, `600 ${size}px ${TEXT_FONT}`, '#ffffff', size * 1.4);
      line += 8;
      write(phase.help, `600 ${size}px ${TEXT_FONT}`, '#ffe08a', size * 1.4);
      line += 14;
      if (t > SKIP_AFTER_MS && Math.floor(t / 500) % 3)
        write('Любая клавиша: продолжить', `600 16px ${TEXT_FONT}`, '#ffffff99', 20);
    }
  }
  c.globalAlpha = 1;
}

// лучи за спиной босса
function drawRays(c: CanvasRenderingContext2D, x: number, y: number, size: number, t: number, color: string) {
  const alpha = c.globalAlpha;
  c.globalAlpha = alpha * 0.14;
  c.fillStyle = color;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + (reducedMotion() ? 0 : t / 4000);
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + Math.cos(a) * size, y + Math.sin(a) * size);
    c.lineTo(x + Math.cos(a + 0.24) * size, y + Math.sin(a + 0.24) * size);
    c.fill();
  }
  c.globalAlpha = alpha;
}

// ---------- молния из рук Вольта в то, что он отключил ----------
const ZAP_MS = 520;

export function zapShow(what: ToolKey | 'hold') {
  const target = $(what === 'hold' ? 'holdc' : 'tool-' + what).getBoundingClientRect(),
    from = $('bossSprite').getBoundingClientRect();
  startShow(
    'zap',
    ZAP_MS,
    60,
    e => {
      for (let i = 0; i < (reducedMotion() ? 4 : 18); i++)
        addBit(e, e.data.toX, e.data.toY, random(-0.4, 0.4), random(-0.5, 0.1), {
          life: random(200, 460),
          r: random(3, 7),
          color: i % 2 ? '#fff6a8' : '#5ce1ff',
        });
      speaker.play('laserHit');
    },
    {
      x: from.left + from.width / 2,
      y: from.top + from.height * 0.6,
      toX: target.left + target.width / 2,
      toY: target.top + target.height / 2,
    },
  );
}

export function drawZap(c: CanvasRenderingContext2D, e: Show<'zap'>, W: number, H: number, dt: number) {
  const { x, y, toX, toY } = e.data,
    STEPS = 9,
    left = 1 - e.t / ZAP_MS;
  c.lineCap = 'round';
  for (const [width, color] of [
    [12, '#5ce1ff55'],
    [5, '#5ce1ff'],
    [2, '#ffffff'],
  ] as const) {
    c.globalAlpha = Math.max(0, left);
    c.strokeStyle = color;
    c.lineWidth = width;
    c.beginPath();
    c.moveTo(x, y);
    for (let i = 1; i < STEPS; i++) {
      // излом меняется несколько раз за вспышку, но у всех трёх слоёв он общий
      const jag = Math.sin(i * 12.9 + Math.floor(e.t / 70) * 4.1) * 26;
      c.lineTo(x + ((toX - x) * i) / STEPS + jag, y + ((toY - y) * i) / STEPS - jag * 0.4);
    }
    c.lineTo(toX, toY);
    c.stroke();
  }
  c.globalAlpha = 1;
  drawExplosions(c, e, dt);
}
