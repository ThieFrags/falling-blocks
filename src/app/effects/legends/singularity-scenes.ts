/** Сингулярность во весь экран: рождение перед боем и гибель после */
import type { LegendKey } from '../../../domain/types';
import { SINGULARITY_INTRO_BEATS as BEATS } from '../../../domain/config/modes/legend-match';
import { WON_BLAST } from '../../canvas/legends/singularity/scene';
import { reducedMotion } from '../../common/dom';
import {
  type Shot,
  bars,
  burst,
  drawView,
  easeIn,
  easeInOut,
  easeOut,
  fill,
  fitFont,
  flash,
  letter,
  mix,
  mixCamera,
  noise,
  portion,
  pulse,
  rays,
  ring,
  shaken,
  subtitle,
} from './cutscene-tools';
import { pieceSprites, portraitOf } from './portraits';

const TAU = Math.PI * 2,
  PIXEL = 3, // небо и диск из таких квадратов, как остальные картинки игры
  STARS = 620,
  DISK_BITS = 1300,
  DISK_TILT = 0.24,
  GOLD = '#ffc27a';

const snap = (v: number) => Math.round(v / PIXEL) * PIXEL;

// Звёзды закручиваются в середину. pull: насколько небо уже затянуто; hole: радиус дыры, она расталкивает свет
function drawStars({ c, w, h, time }: Shot, pull: number, hole: number, alpha = 1) {
  const far = Math.hypot(w, h) * 0.62;
  for (let i = 0; i < STARS; i++) {
    const own = Math.min(1, pull * (0.7 + 1.1 * noise(i, 4))),
      r0 = far * Math.sqrt(noise(i)),
      r = r0 * (1 - easeIn(own)),
      a = noise(i, 1) * TAU + own * own * 5 + time / 60_000,
      bent = r + (hole * hole * 1.6) / Math.max(r, hole * 0.6),
      size = noise(i, 2) > 0.85 ? PIXEL * 2 : PIXEL;
    if (r < hole * 0.5 && hole > 0) continue;
    c.globalAlpha = alpha * (0.35 + 0.65 * noise(i, 3)) * (own >= 1 ? 0 : 1);
    c.fillStyle = ['#ffffff', '#c9b8ff', '#ffd9a8', '#9fd6ff'][i % 4];
    const x = w / 2 + Math.cos(a) * bent,
      y = h / 2 + Math.sin(a) * bent;
    // быстрая звезда тянется чертой
    const trail = pull > 0 ? Math.min(60, own * own * 90) : 0;
    if (trail > 6) {
      c.save();
      c.translate(x, y);
      c.rotate(a + 0.5);
      c.fillRect(0, -size / 2, trail, size);
      c.restore();
    } else c.fillRect(snap(x), snap(y), size, size);
  }
  c.globalAlpha = 1;
}

const HEAT = ['#ffffff', '#fff0c4', '#ffd07a', '#ff9a4a', '#f0564e', '#b1379c', '#6a2fc4'];

// Диск вокруг дыры. Дальняя половина из-за тяжести видна дугой над дырой и под ней
function drawDisk({ c, w, h, time }: Shot, r: number, alpha: number, part: 'far' | 'near') {
  const spin = reducedMotion() ? 0 : time / 1000;
  c.save();
  c.translate(w / 2, h / 2);
  c.rotate(-0.16);
  c.globalCompositeOperation = 'lighter';
  for (let i = 0; i < DISK_BITS; i++) {
    const layer = noise(i) ** 1.6,
      orbit = 1.45 + layer * 2.7,
      a = noise(i, 1) * TAU + (spin * 5.2) / orbit ** 1.5,
      isNear = Math.sin(a) > 0,
      size = r * (0.03 + 0.035 * noise(i, 2)) + 1;
    c.fillStyle = HEAT[Math.min(HEAT.length - 1, Math.floor(layer * HEAT.length))];
    // та сторона, что летит на нас, ярче
    const glow = alpha * (0.62 - 0.38 * Math.cos(a)) * (1 - layer * 0.5);
    if (isNear === (part === 'near')) {
      c.globalAlpha = glow;
      c.fillRect(snap(Math.cos(a) * orbit * r), snap(Math.sin(a) * orbit * r * DISK_TILT), size * 1.9, size);
    }
    if (part === 'far' && !isNear && i % 2) {
      const lift = 1.12 + layer * 0.75,
        up = i % 3 ? -1 : 0.86;
      c.globalAlpha = glow * 0.75;
      c.fillRect(snap(Math.cos(a) * lift * r), snap(Math.abs(Math.sin(a)) * up * lift * r), size, size);
    }
  }
  c.restore();
}

function drawHole({ c, w, h }: Shot, r: number, alpha: number) {
  c.save();
  const halo = c.createRadialGradient(w / 2, h / 2, r * 0.8, w / 2, h / 2, r * 4.6);
  halo.addColorStop(0, '#ff9a4a55');
  halo.addColorStop(0.35, '#8a3fc033');
  halo.addColorStop(1, '#00000000');
  c.globalAlpha = alpha;
  c.globalCompositeOperation = 'lighter';
  c.fillStyle = halo;
  c.fillRect(0, 0, w, h);
  c.restore();
  c.fillStyle = '#000';
  c.beginPath();
  c.arc(w / 2, h / 2, r, 0, TAU);
  c.fill();
  c.save();
  c.globalCompositeOperation = 'lighter';
  for (const [width, color] of [
    [r * 0.16, '#ff8a3a44'],
    [r * 0.07, '#ffd9a0aa'],
    [r * 0.025, '#ffffff'],
  ] as const) {
    c.globalAlpha = alpha;
    c.strokeStyle = color;
    c.lineWidth = width;
    c.beginPath();
    c.arc(w / 2, h / 2, r * 1.05, 0, TAU);
    c.stroke();
  }
  c.restore();
}

const PREY: LegendKey[] = ['eater', 'magnitude', 'architect', 'twins', 'keeper'],
  PREY_TURN = 1.35; // на сколько оборотов хватает каждого

// Остальных боссов затягивает по спирали. k: доля пира; дыра вытягивает их в нитку
function drawPrey({ c, w, h }: Shot, k: number, r: number) {
  PREY.forEach((key, i) => {
    const own = portion(k, i * 0.13, i * 0.13 + 0.46);
    if (own <= 0 || own >= 1) return;
    const sprite = portraitOf(key),
      fall = easeIn(own),
      a = (i / PREY.length) * TAU + 0.5 + (own * 0.45 + fall * 0.75) * PREY_TURN * TAU * 0.6,
      far = mix(Math.hypot(w, h) * 0.56, r * 0.9, own ** 1.5),
      size = (h * 0.3) / Math.max(sprite.width, sprite.height),
      thin = 1 - fall * 0.88;
    for (let ghost = 3; ghost >= 0; ghost--) {
      const back = a - ghost * 0.05 * (1 + fall);
      c.save();
      c.globalAlpha = (ghost ? 0.13 : 1) * Math.min(1, own * 8);
      c.translate(w / 2 + Math.cos(back) * far, h / 2 + Math.sin(back) * far * 0.72);
      c.rotate(back + Math.PI / 2);
      c.scale(size * thin, size * (1 + fall * 1.5) * mix(1, 0.4, own ** 6));
      c.rotate(-(back + Math.PI / 2) * (1 - portion(own, 0.2, 0.7))); // сначала держится прямо, потом его крутит
      c.imageSmoothingEnabled = false;
      c.drawImage(sprite, -sprite.width / 2, -sprite.height / 2);
      c.restore();
    }
  });
}

// обычные фигуры летят в дыру или из неё
function drawPieces({ c, w, h }: Shot, k: number, isOut: boolean, count: number) {
  const sprites = pieceSprites(),
    far = Math.hypot(w, h) * 0.75;
  for (let i = 0; i < count; i++) {
    const own = isOut
      ? portion(k, noise(i, 5) * 0.1, 0.45 + noise(i, 6) * 0.55)
      : portion(k, noise(i, 5) * 0.7, noise(i, 5) * 0.7 + 0.3);
    if (own <= 0 || own >= 1) continue;
    const way = isOut ? easeOut(own) : 1 - easeIn(own),
      a = noise(i) * TAU + (isOut ? 0 : own * 2.2),
      sprite = sprites[i % sprites.length],
      scale = isOut ? 0.3 + easeOut(own) * (0.6 + noise(i, 2) * 2.2) : 0.15 + way * 1.1;
    c.save();
    c.globalAlpha = isOut ? 1 - portion(own, 0.7, 1) : 1;
    c.translate(w / 2 + Math.cos(a) * far * way, h / 2 + Math.sin(a) * far * way);
    c.rotate(noise(i, 3) * TAU + own * (noise(i, 4) - 0.5) * 14);
    c.scale(scale, scale);
    c.drawImage(sprite, -sprite.width / 2, -sprite.height / 2);
    c.restore();
  }
}

// первая искра в темноте
function drawSpark(shot: Shot, k: number) {
  if (k <= 0 || k >= 1) return;
  const { c, w, h, time } = shot,
    beat = 0.6 + 0.4 * Math.sin(time / 90);
  c.save();
  c.globalCompositeOperation = 'lighter';
  c.fillStyle = '#fff';
  const long = h * 0.09 * pulse(k) * beat;
  c.fillRect(w / 2 - long, h / 2 - 1, long * 2, PIXEL);
  c.fillRect(w / 2 - 1, h / 2 - long, PIXEL, long * 2);
  c.fillRect(w / 2 - PIXEL * 1.5, h / 2 - PIXEL * 1.5, PIXEL * 3, PIXEL * 3);
  c.restore();
}

// Буквы по спирали слетаются в имя, а потом по одной падают в куб
function drawName({ c, w, h, k, name, time }: Shot) {
  const gather = portion(k, BEATS.name, BEATS.name + 0.1),
    swallow = portion(k, BEATS.swallow, BEATS.leave + 0.01);
  if (gather <= 0 || swallow >= 1) return;
  const text = name.toUpperCase();
  c.save();
  const size = fitFont(c, text, w * 0.86, h * 0.15),
    step = c.measureText(text).width / text.length,
    y = h * 0.79;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  [...text].forEach((char, i) => {
    const come = easeOut(portion(gather, (i / text.length) * 0.5, (i / text.length) * 0.5 + 0.5)),
      order = noise(i, 9),
      go = easeIn(portion(swallow, order * 0.55, order * 0.55 + 0.45)),
      homeX = w / 2 + (i - (text.length - 1) / 2) * step,
      a = noise(i, 7) * TAU + (1 - come) * 5,
      fly = (1 - come) * w * 0.7,
      tremble = reducedMotion() ? 0 : portion(k, BEATS.swallow - 0.05, BEATS.swallow) * 5,
      jitter = (noise(Math.floor(time / 30) + i) - 0.5) * tremble;
    if (come <= 0 || go >= 1) return;
    c.save();
    c.globalAlpha = Math.min(1, come * 1.5);
    c.translate(
      mix(homeX + Math.cos(a) * fly, w / 2, go) + jitter,
      mix(y + Math.sin(a) * fly, h / 2, go) + jitter,
    );
    c.rotate((1 - come) * 4 + go * 7);
    c.scale(1 - go * 0.9, 1 - go * 0.9);
    letter(c, char, 0, 0, size, i % 2 ? GOLD : '#ffe0b4');
    c.restore();
  });
  c.restore();
}

const FIELD_SPAN = 680; // весь облик по высоте

export function drawSingularityIntro(shot: Shot) {
  const { c, w, h, k, time } = shot,
    mid = { x: 340, y: 340 },
    leave = easeInOut(portion(k, BEATS.leave, 1)),
    blast = portion(k, BEATS.blast, BEATS.name + 0.06);
  c.clearRect(0, 0, w, h);
  fill(shot, '#000', 1 - portion(leave, 0.75, 1));
  if (k < BEATS.collapse) {
    const grow = easeInOut(portion(k, BEATS.wake, BEATS.feast + 0.06)),
      fed = portion(k, BEATS.feast, BEATS.collapse - 0.03),
      gone = easeIn(portion(k, BEATS.collapse - 0.05, BEATS.collapse)),
      beat = 1 + 0.05 * pulse((fed * 5) % 1),
      r = h * (0.02 + 0.1 * grow + 0.055 * fed) * beat * (1 - gone);
    // камера медленно кренится и наезжает
    c.save();
    c.translate(w / 2, h / 2);
    c.rotate((reducedMotion() ? 0 : 0.14) * (k / BEATS.collapse) + gone * 1.2);
    const zoom = 1 + 0.25 * easeInOut(k / BEATS.collapse) + gone * 0.6;
    c.scale(zoom, zoom);
    c.translate(-w / 2, -h / 2);
    drawStars(shot, portion(k, BEATS.wake, BEATS.collapse), grow > 0 ? r : 0, portion(k, 0.01, 0.07));
    if (grow > 0) {
      drawDisk(shot, r, grow, 'far');
      drawHole(shot, r, grow);
      drawPieces(shot, portion(k, BEATS.wake + 0.04, BEATS.collapse), false, 70);
      drawPrey(shot, fed, r);
      drawDisk(shot, r, grow, 'near');
    }
    c.restore();
    drawSpark(shot, portion(k, 0.02, BEATS.wake + 0.03));
    // каждый проглоченный отдаётся волной
    PREY.forEach((_, i) =>
      ring(shot, w / 2, h / 2, h * 0.7, GOLD, portion(fed, i * 0.13 + 0.44, i * 0.13 + 0.62), 20),
    );
    flash(shot, '#fff', 1 - gone, gone);
  } else if (k < BEATS.blast) {
    // тишина: одна дрожащая точка
    const left = 1 - portion(k, BEATS.collapse, BEATS.blast),
      size = PIXEL * (1 + 2 * left * noise(Math.floor(time / 40)));
    c.fillStyle = '#fff';
    c.fillRect(w / 2 - size / 2, h / 2 - size / 2, size, size);
  } else {
    drawStars(shot, 0, h * 0.12, 0.8 * (1 - leave));
    rays(shot, w / 2, h / 2, '#8a5cff', 0.2 * (1 - leave) * portion(k, BEATS.blast, BEATS.name), 24);
    const settle = easeOut(portion(k, BEATS.blast, BEATS.name + 0.1)),
      close = {
        ...mid,
        zoom: h / mix(130, 330, settle),
        angle: (reducedMotion() ? 0 : -2.6) * (1 - settle),
      };
    c.globalAlpha = portion(k, BEATS.blast, BEATS.blast + 0.02);
    // края облика прячем в темноту: куб висит посреди космоса
    drawView(shot, shaken(shot, mixCamera(close, shot.field, leave), portion(blast, 0, 0.8), 110));
    c.globalAlpha = 1;
    const shade = c.createRadialGradient(w / 2, h / 2, h * 0.3, w / 2, h / 2, h * 0.75);
    shade.addColorStop(0, '#00000000');
    shade.addColorStop(1, '#000000');
    c.globalAlpha = 0.85 * (1 - leave);
    c.fillStyle = shade;
    c.fillRect(0, 0, w, h);
    c.globalAlpha = 1;
    drawPieces(shot, blast, true, 90);
    burst(shot, w / 2, h / 2, ['#ffffff', GOLD, '#d45cff', '#8a5cff'], blast, 220, 0.9);
    for (const [i, color] of ['#ffffff', GOLD, '#a46bff'].entries())
      ring(shot, w / 2, h / 2, Math.hypot(w, h) * 0.6, color, portion(blast, i * 0.12, i * 0.12 + 0.55), 46);
    flash(shot, '#fff', portion(k, BEATS.blast - 0.0001, BEATS.blast + 0.045));
    drawName(shot);
    subtitle(shot, portion(k, BEATS.name + 0.05, BEATS.swallow + 0.04));
  }
  bars(shot, easeOut(portion(k, 0, 0.04)) * (1 - leave));
}

const ARENA_WON_MS = 3400; // столько длится гибель на самом поле, см. singularity/scene

// Поле проваливается в точку, взрыв вырывается за его края, проглоченные боссы летят на свободу
export function drawSingularityEnd(shot: Shot) {
  const { c, w, h, time } = shot,
    blastAt = ARENA_WON_MS * WON_BLAST,
    pull = portion(time, 300, blastAt),
    { x, y, zoom } = shot.field,
    // где на экране середина поля
    cx = w / 2 + (FIELD_SPAN / 2 - x) * zoom,
    cy = h / 2 + (FIELD_SPAN / 2 - y) * zoom;
  c.clearRect(0, 0, w, h);
  c.save();
  c.translate(cx - w / 2, cy - h / 2);
  if (time < blastAt) {
    const dark = c.createRadialGradient(
      w / 2,
      h / 2,
      h * mix(0.6, 0.03, easeInOut(pull)),
      w / 2,
      h / 2,
      h * mix(1.3, 0.3, pull),
    );
    dark.addColorStop(0, '#00000000');
    dark.addColorStop(1, '#000000');
    c.globalAlpha = easeOut(pull);
    c.fillStyle = dark;
    c.fillRect(-w, -h, w * 3, h * 3);
    c.globalAlpha = 1;
    drawPieces(shot, pull, false, 60);
    c.restore();
    return;
  }
  const after = time - blastAt,
    calm = portion(after, 900, 2600);
  c.fillStyle = '#000';
  c.globalAlpha = 0.94;
  c.fillRect(-w, -h, w * 3, h * 3);
  c.globalAlpha = 1;
  drawStars(shot, 0, 0, calm);
  rays(shot, w / 2, h / 2, GOLD, 0.3 * (1 - calm) + 0.1, 26);
  const out = portion(after, 0, 2800);
  drawPieces(shot, out, true, 130);
  PREY.forEach((key, i) => {
    const own = portion(after, i * 90, 2500 + i * 90);
    if (own <= 0 || own >= 1) return;
    const sprite = portraitOf(key),
      a = (i / PREY.length) * TAU - 1.2,
      far = easeOut(own) * w * 0.62,
      size = ((0.05 + 0.32 * easeOut(own)) * h) / Math.max(sprite.width, sprite.height);
    c.save();
    c.translate(w / 2 + Math.cos(a) * far, h / 2 + Math.sin(a) * far * 0.7);
    c.rotate((reducedMotion() ? 0 : 1 - easeOut(own)) * 8);
    c.scale(size, size);
    c.imageSmoothingEnabled = false;
    c.drawImage(sprite, -sprite.width / 2, -sprite.height / 2);
    c.restore();
  });
  burst(shot, w / 2, h / 2, ['#ffffff', GOLD, '#d45cff', '#6ee7a0', '#4cc9f0'], out, 320, 1);
  for (let i = 0; i < 4; i++)
    ring(
      shot,
      w / 2,
      h / 2,
      Math.hypot(w, h) * 0.8,
      ['#fff', GOLD, '#a46bff', '#4cc9f0'][i],
      portion(after, i * 220, i * 220 + 1300),
      60,
    );
  c.restore();
  flash(shot, '#fff', portion(after, -1, 1100));
  const show = portion(after, 1300, 2100);
  if (show <= 0) return;
  c.save();
  c.globalAlpha = show;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  const size = fitFont(c, 'СИНГУЛЯРНОСТЬ', w * 0.8, h * 0.13);
  letter(c, 'СИНГУЛЯРНОСТЬ', w / 2, h * 0.42, size, GOLD);
  const small = fitFont(c, 'ПОВЕРЖЕНА', w * 0.5, h * 0.08);
  letter(c, 'ПОВЕРЖЕНА', w / 2, h * 0.42 + size * 1.3, small, '#fff');
  c.restore();
}
