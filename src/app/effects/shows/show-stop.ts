/** знак «STOP» за пропущенный вопрос */
import type { Show } from '../../canvas/field/fx';
import { game } from '../../../domain/state/state';
import { el, random, reducedMotion } from '../../common/dom';
import { DISPLAY_FONT, TEXT_FONT } from '../../common/fonts';
import { speaker } from '../../common/speaker';
import { addBit, drawExplosions, shakeScreen, startShow, wrapText } from './shows';

const FIRST_MS = 2200, // первый пропуск за партию: надо успеть прочитать
  REPEAT_MS = 1500,
  SLAP_AT = 150, // знак долетел и влепился
  OUT_MS = 180,
  TILT = -0.09; // влеплен криво

const SPRITE = 44, // сторона знака в пикселях рисунка
  TITLE_COLOR = '#ffd23f',
  PENALTY_COLOR = '#c81e3a';

// Останавливает игру: знак закрывает поле, и терять из-за него фигуру нечестно.
export function stopShow(title: string, effects: string[], isLong: boolean, next: () => void) {
  const e = startShow('stop', isLong ? FIRST_MS : REPEAT_MS, SLAP_AT, slap, { title, effects }, true);
  e.onEnd = next;
}

function slap(e: Show<'stop'>) {
  speaker.play('thud');
  shakeScreen(420, 14);
  if (reducedMotion()) return;
  const { x, y, size } = signPlace(innerWidth, innerHeight, 1);
  for (let i = 0; i < 26; i++) {
    const a = random(0, 6.29),
      v = random(0.25, 0.7);
    addBit(
      e,
      x + Math.cos(a) * size * 0.45,
      y + Math.sin(a) * size * 0.45,
      Math.cos(a) * v,
      Math.sin(a) * v,
      {
        life: random(300, 700),
        r: random(5, 12),
        color: i % 3 ? '#e0263f' : '#ffffff',
      },
    );
  }
}

// знак в верхней части окна: под ним надпись и штраф
function signPlace(W: number, H: number, titleLines: number) {
  const size = Math.max(130, Math.min(300, H * 0.4, W * 0.6));
  return { x: W / 2, y: H * (titleLines > 1 ? 0.3 : 0.32), size };
}

export function drawStop(c: CanvasRenderingContext2D, e: Show<'stop'>, W: number, H: number, dt: number) {
  if (game.state === 'over') {
    e.dur = 0; // штраф закончил партию: сразу итоги
    return;
  }
  const { title, effects } = e.data,
    t = reducedMotion() ? Math.max(e.t, SLAP_AT + 1) : e.t,
    fade = Math.min(1, t / 100) * Math.min(1, Math.max(0, e.dur - e.t) / OUT_MS);
  c.fillStyle = `rgba(6,4,14,${0.8 * fade})`;
  c.fillRect(0, 0, W, H);
  drawExplosions(c, e, dt); // осколки под знаком и надписью: читать не мешают
  c.globalAlpha = fade;
  c.textAlign = 'center';
  c.textBaseline = 'middle';

  const titleSize = Math.max(17, Math.min(42, W / 22));
  c.font = `400 ${titleSize}px ${DISPLAY_FONT}`;
  const lines = wrapText(c, title, W - 40),
    sign = signPlace(W, H, lines.length);
  drawSign(c, sign.x, sign.y, sign.size, t);
  if (t > SLAP_AT) {
    let y = sign.y + sign.size / 2 + 20 + titleSize;
    c.font = `400 ${titleSize}px ${DISPLAY_FONT}`;
    c.fillStyle = TITLE_COLOR;
    for (const line of lines) {
      c.fillText(line, W / 2, y);
      y += titleSize * 1.4;
    }
    y += 4;
    c.font = `600 ${Math.min(24, W / 20)}px ${TEXT_FONT}`;
    c.fillStyle = '#ffffff';
    c.fillText('Ваши действия имеют последствия', W / 2, y);
    y += 44;
    for (const effect of effects) {
      drawPenalty(c, effect, W, y);
      y += 48;
    }
  }
  c.globalAlpha = 1;
}

// строка штрафа на красной плашке
function drawPenalty(c: CanvasRenderingContext2D, text: string, W: number, y: number) {
  c.font = `700 ${Math.min(24, W / 16)}px ${TEXT_FONT}`;
  const wide = c.measureText(text).width + 36;
  c.fillStyle = '#ffffff';
  c.fillRect(W / 2 - wide / 2 - 3, y - 23, wide + 6, 42);
  c.fillStyle = PENALTY_COLOR;
  c.fillRect(W / 2 - wide / 2, y - 20, wide, 36);
  c.fillStyle = '#ffffff';
  c.fillText(text, W / 2, y - 1);
}

// летит на экран увеличенным, потом коротко пружинит
function drawSign(c: CanvasRenderingContext2D, x: number, y: number, size: number, t: number) {
  const fly = Math.min(1, t / SLAP_AT),
    after = Math.max(0, t - SLAP_AT),
    bounce = reducedMotion() ? 0 : Math.sin(after / 28) * 0.09 * Math.max(0, 1 - after / 260),
    scale = 1 + (1 - fly) ** 2 * 2.4 - bounce;
  c.save();
  c.translate(x, y);
  c.rotate(TILT - (1 - fly) * 0.5);
  c.scale(scale, scale);
  c.imageSmoothingEnabled = false;
  c.drawImage(signSprite(), -size / 2, -size / 2, size, size);
  c.scale(1, 1.6); // буквы вытянуты, как на дорожном знаке
  c.font = `400 ${size * 0.31}px ${DISPLAY_FONT}`;
  c.fillStyle = '#ffffff';
  c.fillText('STOP', size * 0.012, size * 0.01);
  c.restore();
}

// пиксельный восьмиугольник: тёмный край, белая кайма, красное поле с бликом и тенью
let sprite: HTMLCanvasElement | null = null;
function signSprite() {
  if (sprite) return sprite;
  sprite = el('canvas');
  sprite.width = sprite.height = SPRITE;
  const c = sprite.getContext('2d')!,
    R = SPRITE / 2;
  for (let j = 0; j < SPRITE; j++)
    for (let i = 0; i < SPRITE; i++) {
      const dx = Math.abs(i + 0.5 - R),
        dy = Math.abs(j + 0.5 - R),
        inside = R - Math.max(dx, dy, (dx + dy) / Math.SQRT2); // сколько пикселей до края
      if (inside < 0) continue;
      if (inside < 1) c.fillStyle = '#2a0610';
      else if (inside < 3.2) c.fillStyle = '#ffffff';
      else if (inside < 4.4) c.fillStyle = j < R ? '#ff5a6c' : '#8f1027';
      else c.fillStyle = '#d3202f';
      c.fillRect(i, j, 1, 1);
    }
  return sprite;
}
