/** заставки и концовки боёв с легендарными боссами на холсте поверх страницы */
import {
  LEGEND_INTRO_MS,
  LEGEND_OUTRO_MS,
  SINGULARITY_WON_MS,
} from '../../../domain/config/modes/legend-match';
import { legend } from '../../../domain/state/state';
import type { LegendKey } from '../../../domain/types';
import { $ } from '../../common/dom';
import { paintCanvas } from '../../canvas/pixi/page-canvas';
import { arenaScene } from './arena-scene';
import { drawBossIntro } from './boss-intros';
import {
  type Camera,
  type Shot,
  burst,
  fill,
  fitFont,
  flash,
  letter,
  mix,
  easeOut,
  portion,
  rays,
  ring,
} from './cutscene-tools';
import { drawSingularityEnd, drawSingularityIntro } from './singularity-scenes';

const MAX_WIDTH = 1600; // больше точек не видно, а рисовать дольше

// кадр, в котором картинка совпадёт с полем на странице: туда камера приходит в конце
function fieldCamera(width: number, w: number, h: number, density: number): Camera {
  const arena = $('arena').getBoundingClientRect(),
    zoom = (arena.width * density) / width;
  return { x: (w / 2 - arena.left * density) / zoom, y: (h / 2 - arena.top * density) / zoom, zoom };
}

const WIN_AT_MS = 2300; // к этому времени босс на поле уже развалился

// вспышка, лучи и имя: поле под ними видно
function drawWin(shot: Shot, accent: string) {
  const { c, w, h, time, name } = shot,
    after = time - WIN_AT_MS;
  if (after <= 0) return;
  const show = easeOut(portion(after, 0, 350)),
    fade = 1 - portion(after, 1950, 2300);
  fill(shot, '#000', 0.62 * show * fade);
  rays(shot, w / 2, h / 2, accent, 0.22 * show * fade);
  burst(shot, w / 2, h / 2, [accent, '#ffffff', '#ffd166'], portion(after, 0, 1500), 160, 0.8);
  ring(shot, w / 2, h / 2, w * 0.7, accent, portion(after, 0, 800), 40);
  flash(shot, '#fff', portion(after, 0, 450), 0.8);
  c.save();
  c.globalAlpha = show * fade;
  c.translate(w / 2, h / 2);
  c.scale(mix(1.8, 1, show), mix(1.8, 1, show));
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  const size = fitFont(c, name.toUpperCase(), w * 0.76, h * 0.12);
  letter(c, name.toUpperCase(), 0, -size * 0.5, size, accent);
  const small = fitFont(c, 'ПОБЕДА!', w * 0.4, h * 0.07);
  letter(c, 'ПОБЕДА!', 0, size * 0.75, small, '#fff');
  c.restore();
}

// темнота подступает с краёв, посередине остаётся победитель
function drawLoss(shot: Shot) {
  const { c, w, h, time } = shot,
    k = easeOut(portion(time, 500, LEGEND_OUTRO_MS.lost)),
    { size } = shot.view,
    { x, y, zoom } = shot.field,
    cx = w / 2 + (size.width / 2 - x) * zoom,
    cy = h / 2 + (size.height / 2 - y) * zoom,
    shade = c.createRadialGradient(cx, cy, h * 0.2, cx, cy, h);
  shade.addColorStop(0, '#1c030900');
  shade.addColorStop(1, '#1c0309');
  c.globalAlpha = k;
  c.fillStyle = shade;
  c.fillRect(0, 0, w, h);
  c.globalAlpha = 1;
}

export function drawCutscene(canvas: HTMLCanvasElement) {
  const scene = arenaScene(),
    { key, stage, left } = legend;
  if (!scene || !key || (stage !== 'intro' && stage !== 'outro')) return;
  if (!$('arena').clientWidth) return; // окно слишком низкое, поля не видно
  const density = Math.min(devicePixelRatio, MAX_WIDTH / canvas.clientWidth) || 1,
    w = Math.round(canvas.clientWidth * density),
    h = Math.round(canvas.clientHeight * density);
  if (canvas.width !== w || canvas.height !== h) Object.assign(canvas, { width: w, height: h });
  const isWon = scene.battle.status === 'won',
    won = key === 'singularity' ? SINGULARITY_WON_MS : LEGEND_OUTRO_MS.won,
    length = stage === 'intro' ? LEGEND_INTRO_MS[key] : isWon ? won : LEGEND_OUTRO_MS.lost,
    time = length - left,
    { legend: logic, view, scenery, battle } = scene;
  const shot: Omit<Shot, 'c'> = {
    w,
    h,
    k: Math.min(1, time / length),
    time,
    view,
    scenery,
    battle,
    name: logic.name,
    line: logic.line,
    field: fieldCamera(view.size.width, w, h, density),
  };
  paintCanvas(canvas, c => {
    c.imageSmoothingEnabled = false;
    drawStage({ ...shot, c }, key, stage, isWon);
  });
}

function drawStage(shot: Shot, key: LegendKey, stage: 'intro' | 'outro', isWon: boolean) {
  if (stage === 'intro') {
    if (key === 'singularity') drawSingularityIntro(shot);
    else drawBossIntro(shot, key);
    return;
  }
  if (!isWon) drawLoss(shot);
  else if (key === 'singularity') drawSingularityEnd(shot);
  else drawWin(shot, shot.view.accent);
}
