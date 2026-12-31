/** заставки пяти легендарных боссов: две детали крупно, удар с именем, отъезд к полю */
import type { LegendKey } from '../../../domain/types';
import { LEGEND_INTRO_BEATS as BEATS } from '../../../domain/config/modes/legend-match';
import {
  type Camera,
  type Shot,
  bars,
  burst,
  drawView,
  easeIn,
  easeInOut,
  easeOut,
  fill,
  flash,
  mixCamera,
  noise,
  portion,
  pulse,
  rays,
  ring,
  shaken,
  slamName,
  subtitle,
  tint,
} from './cutscene-tools';
import type { Brush } from '../../canvas/pixi/brush';

// span: сколько точек облика помещается по высоте экрана
interface Framing {
  x: number;
  y: number;
  span: number;
  angle?: number;
}
type Move = [from: Framing, to: Framing];

interface Intro {
  colors: string[]; // первый: имя и вспышка
  backdrop: string; // что видно за краем облика
  shots: [Move, Move];
  slam: Move;
  // раздвоенный кадр удара: две половины сталкиваются
  halves?: { first: Move; second: Move; isStacked: boolean };
  cut: (shot: Shot, k: number) => void; // переход между кадрами: 0,5 экран закрыт целиком
  extra?: (shot: Shot, slam: number) => void; // slam: от удара до отъезда
}

const CUT = 0.07; // сколько длится переход
const still = (x: number, y: number, span: number): Framing => ({ x, y, span });

const toCamera = ({ h }: Shot, { x, y, span, angle }: Framing): Camera => ({ x, y, zoom: h / span, angle });
const between = (shot: Shot, [from, to]: Move, k: number) =>
  mixCamera(toCamera(shot, from), toCamera(shot, to), k);

// веки: экран моргает
function blink({ c, w, h }: Shot, k: number) {
  const shut = pulse(k) ** 0.6;
  c.fillStyle = '#12060a';
  for (const side of [0, 1]) {
    const edge = side ? h : 0,
      dir = side ? -1 : 1;
    c.beginPath();
    c.moveTo(0, edge);
    c.lineTo(w, edge);
    c.lineTo(w, edge + dir * h * 0.55 * shut * 0.4);
    c.quadraticCurveTo(w / 2, edge + dir * h * 1.05 * shut * 0.95, 0, edge + dir * h * 0.55 * shut * 0.4);
    c.fill();
  }
  if (shut > 0.93) c.fillRect(0, 0, w, h);
}

// челюсти: клац
function bite({ c, w, h }: Shot, k: number) {
  const shut = pulse(k) ** 0.7,
    teeth = 9,
    size = w / teeth;
  for (const side of [0, 1]) {
    c.save();
    if (side) {
      c.translate(0, h);
      c.scale(1, -1);
    }
    const gum = (h / 2) * shut * 1.16 - size * 0.55;
    c.fillStyle = '#5e1030';
    c.fillRect(0, 0, w, gum);
    c.fillStyle = '#8c1f48';
    c.fillRect(0, gum - size * 0.16, w, size * 0.16);
    for (let i = 0; i <= teeth; i++) {
      const x = (i - (side ? 0.5 : 0)) * size,
        long = size * (0.5 + 0.3 * noise(i, side));
      // ступеньками, как всё в облике Пожирателя
      for (let s = 0; s < 4; s++) {
        c.fillStyle = s === 3 ? '#d9c7a8' : '#fff4dc';
        c.fillRect(x + (s * size) / 10, gum + (s * long) / 4, size * (0.94 - s / 5), long / 4 + 1);
      }
    }
    c.restore();
  }
  if (Math.abs(k - 0.5) < 0.12) fill({ c, w, h } as Shot, '#2a0716');
}

// стрелка часов обходит круг и стирает кадр
function sweepHand({ c, w, h }: Shot, k: number) {
  const far = Math.hypot(w, h),
    from = -Math.PI / 2,
    isClosing = k < 0.5,
    turn = (isClosing ? k * 2 : k * 2 - 1) * Math.PI * 2;
  c.fillStyle = '#0a1b1f';
  c.beginPath();
  c.moveTo(w / 2, h / 2);
  if (isClosing) c.arc(w / 2, h / 2, far, from, from + turn);
  else c.arc(w / 2, h / 2, far, from + turn, from + Math.PI * 2);
  c.fill();
  c.save();
  c.translate(w / 2, h / 2);
  c.rotate(turn);
  c.fillStyle = '#e5b45c';
  c.fillRect(-7, -far, 14, far);
  c.fillStyle = '#7de8e0';
  c.fillRect(-2, -far, 4, far);
  c.restore();
}

// лист чертежа проезжает по диагонали
function slideSheet({ c, w, h }: Shot, k: number) {
  const x = (k * 2 - 1) * w * 1.7;
  c.save();
  c.transform(1, 0, -0.35, 1, h * 0.17, 0);
  c.fillStyle = '#12357e';
  c.fillRect(x - w * 0.35, 0, w * 1.7, h);
  c.fillStyle = '#ffffff22';
  for (let gx = x - w * 0.35; gx < x + w * 1.35; gx += 40) c.fillRect(gx, 0, 1, h);
  for (let gy = 0; gy < h; gy += 40) c.fillRect(x - w * 0.35, gy, w * 1.7, 1);
  c.fillStyle = '#fff';
  c.fillRect(x - w * 0.35 - 6, 0, 6, h);
  c.fillRect(x + w * 1.35, 0, 6, h);
  c.restore();
}

// створки магнита: красная и синяя схлопываются
function clamp({ c, w, h }: Shot, k: number) {
  const shut = easeIn(pulse(k)),
    size = (h / 2 + 2) * shut;
  c.fillStyle = '#c52338';
  c.fillRect(0, 0, w, size);
  c.fillStyle = '#2f6fe0';
  c.fillRect(0, h - size, w, size);
  c.fillStyle = '#dfe6f2';
  c.fillRect(0, size - 16, w, 16);
  c.fillRect(0, h - size, w, 16);
}

// железные опилки тянутся к полюсам
function filings({ c, w, h, time }: Shot, slam: number) {
  c.save();
  c.strokeStyle = '#c9d2e0';
  c.lineWidth = 3;
  for (let i = 0; i < 110; i++) {
    const run = (noise(i) + (time / 1000) * (0.25 + noise(i, 1) * 0.5)) % 1,
      side = i % 2 ? 1 : -1,
      x = w * noise(i, 2) + Math.sin(run * 6 + i) * 18,
      y = h / 2 + side * run * run * h * 0.6;
    c.globalAlpha = 0.65 * pulse(run) * (1 - slam * 0.5);
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + (noise(i, 3) - 0.5) * 9, y + side * (6 + run * 26));
    c.stroke();
  }
  c.restore();
}

// шестерёнка силуэтом
function gear(c: Brush, x: number, y: number, r: number, angle: number, color: string) {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.fillStyle = color;
  c.beginPath();
  c.arc(0, 0, r, 0, Math.PI * 2);
  c.arc(0, 0, r * 0.45, 0, Math.PI * 2, true);
  c.fill();
  const teeth = 12;
  for (let i = 0; i < teeth; i++) {
    c.rotate((Math.PI * 2) / teeth);
    c.fillRect(-r * 0.13, -r * 1.2, r * 0.26, r * 0.26);
  }
  c.restore();
}

function gears(shot: Shot, slam: number) {
  const { c, w, h, time } = shot,
    turn = time / 1400;
  c.save();
  c.globalAlpha = 0.85;
  gear(c, 0, h, h * 0.36, turn, '#0c2329');
  gear(c, w, 0, h * 0.42, -turn * 0.8, '#0c2329');
  gear(c, w * 1.01, h * 0.98, h * 0.24, turn * 1.4, '#123039');
  c.restore();
  for (const at of [0, 0.22, 0.44])
    ring(shot, w / 2, h * 0.45, h * 1.1, '#e5b45c', portion(slam, at, at + 0.5), 18);
}

// размерные линии чертежа вокруг кадра
function dimensions({ c, w, h, k }: Shot, slam: number) {
  c.save();
  c.strokeStyle = '#ffffffcc';
  c.setLineDash([14, 9]);
  c.lineWidth = 2;
  const drawn = easeOut(portion(k, 0.02, 0.2)) * (1 - slam);
  for (const [x1, y1, x2, y2] of [
    [0.06, 0.2, 0.94, 0.2],
    [0.06, 0.8, 0.94, 0.8],
    [0.1, 0.12, 0.1, 0.88],
    [0.9, 0.12, 0.9, 0.88],
  ]) {
    c.beginPath();
    c.moveTo(x1 * w, y1 * h);
    c.lineTo((x1 + (x2 - x1) * drawn) * w, (y1 + (y2 - y1) * drawn) * h);
    c.stroke();
  }
  c.restore();
}

// слюна и крошки сыплются сверху
function crumbs({ c, w, h, time }: Shot, slam: number) {
  c.save();
  for (let i = 0; i < 46; i++) {
    const fall = (noise(i) + time / (1500 + noise(i, 1) * 2200)) % 1,
      size = 5 + noise(i, 2) * 12;
    c.globalAlpha = 0.8 * (1 - slam * 0.6);
    c.fillStyle = ['#e58ab4', '#ffe0a8', '#9adfff', '#b6f09c'][i % 4];
    c.fillRect(noise(i, 3) * w, fall * (h + 40) - 20, size, size);
  }
  c.restore();
}

// тёмные сосуды по краям, пульсируют вместе с сердцем
function veins({ c, w, h, time }: Shot) {
  const beat = 0.6 + 0.4 * Math.abs(Math.sin(time / 330));
  c.save();
  c.lineCap = 'round';
  for (let i = 0; i < 26; i++) {
    const isLeft = i % 2 === 0,
      dir = isLeft ? 1 : -1,
      long = w * (0.07 + noise(i) * 0.13) * beat;
    let x = isLeft ? 0 : w,
      y = noise(i, 1) * h;
    c.strokeStyle = tint('#b3213c', 0.35 + 0.4 * noise(i, 2));
    c.lineWidth = 3 + noise(i, 3) * 6;
    c.beginPath();
    c.moveTo(x, y);
    for (let s = 1; s <= 4; s++) {
      x += (dir * long) / 4;
      y += (noise(i, 3 + s) - 0.5) * 60;
      c.lineTo(x, y);
    }
    c.stroke();
  }
  c.restore();
}

export const INTROS: Record<Exclude<LegendKey, 'singularity'>, Intro> = {
  magnitude: {
    colors: ['#ff5d6c', '#4f94ff', '#ffffff'],
    backdrop: '#0b0d18',
    shots: [
      [still(262, 34, 150), still(262, 34, 105)],
      [still(44, 320, 230), still(44, 352, 120)],
    ],
    slam: [still(262, 350, 200), still(262, 350, 180)],
    halves: {
      first: [still(262, 30, 190), still(262, 30, 172)],
      second: [still(262, 668, 190), still(262, 668, 172)],
      isStacked: true,
    },
    cut: clamp,
    extra: filings,
  },
  twins: {
    colors: ['#f2b134', '#b07cff', '#ffe9e0'],
    backdrop: '#160a10',
    shots: [
      [still(231, 62, 40), still(231, 62, 130)],
      [still(231, 645, 40), still(231, 645, 130)],
    ],
    slam: [still(231, 354, 300), still(231, 354, 280)],
    halves: {
      first: [still(231, 58, 150), still(231, 56, 138)],
      second: [still(231, 648, 150), still(231, 650, 138)],
      isStacked: false,
    },
    cut: blink,
    extra: veins,
  },
  eater: {
    colors: ['#ff8fc0', '#ffe0a8', '#ffffff'],
    backdrop: '#1d0c18',
    shots: [
      [still(221, 604, 34), still(221, 602, 46)],
      [still(207, 562, 40), still(236, 562, 40)],
    ],
    slam: [still(221, 575, 150), still(221, 578, 128)],
    cut: bite,
    extra: crumbs,
  },
  keeper: {
    colors: ['#7de8e0', '#e5b45c', '#ffffff'],
    backdrop: '#07161a',
    shots: [
      [still(490, 590, 170), still(490, 590, 120)],
      [still(490, 345, 250), still(490, 345, 170)],
    ],
    slam: [still(492, 170, 260), still(492, 175, 235)],
    cut: sweepHand,
    extra: gears,
  },
  architect: {
    colors: ['#ffd23f', '#7fb2ff', '#ffffff'],
    backdrop: '#0b2256',
    shots: [
      [
        { x: 350, y: 390, span: 210, angle: -0.08 },
        { x: 350, y: 370, span: 150, angle: 0.04 },
      ],
      [still(470, 340, 260), still(440, 300, 190)],
    ],
    slam: [
      { x: 440, y: 215, span: 250, angle: 0.05 },
      { x: 440, y: 215, span: 222, angle: 0.02 },
    ],
    cut: slideSheet,
    extra: dimensions,
  },
};

// половины прилетают с двух сторон и сталкиваются в середине
function drawHalves(
  shot: Shot,
  { first, second, isStacked }: NonNullable<Intro['halves']>,
  slam: number,
  jolt: number,
) {
  const { c, w, h } = shot,
    apart = 1 - easeIn(portion(slam, 0, 0.07)),
    k = easeOut(slam);
  [first, second].forEach((move, i) => {
    const side = i ? 1 : -1;
    c.save();
    c.beginPath();
    if (isStacked) {
      c.translate(0, side * apart * h * 0.5);
      c.rect(0, i ? h / 2 : 0, w, h / 2);
    } else {
      c.translate(side * apart * w * 0.6, 0);
      const slant = w * 0.07;
      c.moveTo(i ? w : 0, 0);
      c.lineTo(w / 2 + slant, 0);
      c.lineTo(w / 2 - slant, h);
      c.lineTo(i ? w : 0, h);
    }
    c.clip();
    c.translate(isStacked ? 0 : side * w * 0.25, isStacked ? side * h * 0.25 : 0);
    drawView(shot, shaken(shot, between(shot, move, k), jolt, 60));
    c.restore();
  });
  c.save();
  c.fillStyle = '#fff';
  c.globalAlpha = 0.85 * (1 - portion(slam, 0.1, 0.6)) * (1 - apart);
  if (isStacked) c.fillRect(0, h / 2 - 4, w, 8);
  else {
    c.translate(w / 2, h / 2);
    c.rotate(Math.atan2(w * 0.14, h));
    c.fillRect(-4, -h, 8, h * 2);
  }
  c.restore();
}

export function drawBossIntro(shot: Shot, key: Exclude<LegendKey, 'singularity'>) {
  const { c, w, h, k } = shot,
    { colors, backdrop, shots, slam: slamMove, halves, cut, extra } = INTROS[key],
    [color] = colors,
    slam = portion(k, BEATS.slam, BEATS.leave),
    hit = BEATS.slam + (halves ? 0.025 : 0.01), // половинам ещё надо долететь
    jolt = portion(k, hit, BEATS.slam + 0.16),
    leave = easeInOut(portion(k, BEATS.leave, 1));
  c.clearRect(0, 0, w, h);
  fill(shot, backdrop, 1 - portion(k, 0.95, 1));
  if (k < BEATS.slam) {
    const isSecond = k >= BEATS.detail,
      part = isSecond ? portion(k, BEATS.detail, BEATS.slam) : portion(k, 0, BEATS.detail);
    drawView(shot, between(shot, shots[+isSecond], easeOut(part)));
    extra?.(shot, 0);
  } else if (k < BEATS.leave) {
    rays(shot, w / 2, h * 0.45, color, 0.13);
    if (halves) drawHalves(shot, halves, slam, jolt);
    else drawView(shot, shaken(shot, between(shot, slamMove, easeOut(slam)), jolt, 70));
    extra?.(shot, slam);
    burst(shot, w / 2, h * 0.5, colors, portion(k, hit, BEATS.slam + 0.24));
    ring(shot, w / 2, h * 0.5, w * 0.7, color, portion(k, hit, BEATS.slam + 0.14), 30);
  } else {
    const [, end] = slamMove;
    drawView(shot, mixCamera(toCamera(shot, end), shot.field, leave));
  }
  // темнота в начале и перед самым ударом
  fill(shot, '#000', 1 - portion(k, 0, 0.09));
  if (halves && k >= BEATS.leave) flash(shot, '#fff', portion(k, BEATS.leave, BEATS.leave + 0.08), 0.9);
  for (const at of halves ? [BEATS.detail] : [BEATS.detail, BEATS.slam]) {
    const part = portion(k, at - CUT / 2, at + CUT / 2);
    if (part > 0 && part < 1) cut(shot, part);
  }
  if (halves) {
    const part = portion(k, BEATS.slam - CUT / 2, BEATS.slam);
    if (part > 0 && part < 1) cut(shot, part / 2);
  }
  flash(shot, '#fff', portion(k, BEATS.slam + CUT / 2, BEATS.slam + 0.12), 0.8);
  bars(shot, easeOut(portion(k, 0, 0.06)) * (1 - leave));
  slamName(shot, halves?.isStacked ? 0.5 : 0.76, color, portion(k, BEATS.slam + 0.02, BEATS.leave + 0.03));
  subtitle(shot, portion(k, BEATS.slam + 0.06, BEATS.leave + 0.05));
}
