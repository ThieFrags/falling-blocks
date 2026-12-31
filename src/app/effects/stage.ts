/** сцена: запускает и рисует большие эффекты */
import type { Stage } from '../../domain/ports/ports';
import type { Show, ShowKind } from '../canvas/field/fx';
import { game } from '../../domain/state/state';
import { isFrozen } from '../../domain/rules/frozen';
import { $ } from '../common/dom';
import { drawActivePiece } from '../canvas/field/board';
import { boardRect } from '../canvas/field/canvas';
import { fx } from '../canvas/field/fx';
import { bossDeathShow, bossIntroShow, drawBossDeath, drawBossIntro } from './shows/show-boss';
import { drawDynamite, dynamiteShow } from './shows/show-dynamite';
import { drawLaser, laserShow } from './shows/show-laser';
import { drawPhase, drawZap, phaseShow } from './shows/show-phase';
import { drawPickaxe, pickaxeShow } from './shows/show-pickaxe';
import { drawRainbow, rainbowShow } from './shows/show-rainbow';
import {
  bannerShow,
  blockFx,
  cartShow,
  drawBanner,
  drawBurst,
  drawCart,
  drawRewind,
  rewindFx,
} from './shows/show-run';
import { spinShow, tickSpin } from './shows/show-spin';
import { drawStop, stopShow } from './shows/show-stop';
import { drawTsunami, tsunamiShow } from './shows/show-tsunami';
import { clearShows } from './shows/shows';
import type { Brush } from '../canvas/pixi/brush';
import { clearCanvas, paintCanvas } from '../canvas/pixi/page-canvas';

type ShowPainter<K extends ShowKind> = (c: Brush, show: Show<K>, W: number, H: number, dt: number) => void;
export const SHOW_PAINTERS: { [K in ShowKind]: ShowPainter<K> } = {
  laser: drawLaser,
  rainbow: drawRainbow,
  dynamite: drawDynamite,
  pickaxe: drawPickaxe,
  tsunami: drawTsunami,
  bossIntro: drawBossIntro,
  banner: drawBanner,
  stop: drawStop,
  cart: drawCart,
  burst: drawBurst,
  rewind: drawRewind,
  bossDeath: drawBossDeath,
  bossPhase: drawPhase,
  zap: drawZap,
  spin: tickSpin,
};

// фигура и её тень поверх любых взрывов: игрок всегда видит, чем управляет
export function drawPieceOnTop(c: Brush) {
  const r = boardRect();
  c.save();
  c.translate(r.left, r.top);
  c.scale(r.width / 300, r.width / 300);
  c.beginPath();
  c.rect(0, 0, 300, 600);
  c.clip();
  drawActivePiece(c);
  c.restore();
}

export function tickShows() {
  if (!fx.shows.length) return;
  const cv = $<HTMLCanvasElement>('epic'),
    W = innerWidth,
    H = innerHeight; // без учёта плотности экрана: эффектам нужна плавность, а не чёткость
  if (cv.width !== W || cv.height !== H) {
    cv.width = W;
    cv.height = H;
  }
  paintCanvas(cv, c => drawShows(c, W, H));
  if (!fx.shows.length) clearCanvas(cv);
}

function drawShows(c: Brush, W: number, H: number) {
  for (const e of [...fx.shows]) {
    if (e.blocking && game.state === 'pause') {
      e.start = performance.now() - e.t; // на паузе плашки и выход босса ждут
      continue;
    }
    const t = performance.now() - e.start,
      dt = Math.min(100, t - e.t); // длительность по часам, даже если кадры медленные
    e.t = t;
    if (!e.done && e.t >= e.hitAt) {
      e.done = true;
      if (game.state !== 'over' || e.blocking) e.onHit?.(e);
    }
    (SHOW_PAINTERS[e.kind as ShowKind] as ShowPainter<ShowKind>)(c, e, W, H, dt);
    if (e.t < e.dur) continue;
    fx.shows = fx.shows.filter(o => o !== e);
    e.onEnd?.();
  }
  if (!isFrozen() && ['play', 'quiz'].includes(game.state)) drawPieceOnTop(c);
}

// порт stage: логика просит эффект, а как он выглядит и звучит, решают effects/shows/show-*
export const showStage: Stage = {
  play(cue, next = () => {}) {
    if (cue.kind === 'banner') bannerShow(cue.title, cue.text, next);
    else if (cue.kind === 'spin') spinShow(cue.ms, next);
    else if (cue.kind === 'stop') stopShow(cue.title, cue.effects, cue.isLong, next);
    else if (cue.kind === 'bossIntro') bossIntroShow(cue.boss);
    else if (cue.kind === 'bossPhase') phaseShow(cue.boss, cue.isNew);
    else if (cue.kind === 'bossDeath') bossDeathShow(next);
    else if (cue.kind === 'laser') laserShow(next);
    else if (cue.kind === 'rainbow') rainbowShow();
    else if (cue.kind === 'dynamite') dynamiteShow(cue.x, cue.y, cue.colors);
    else if (cue.kind === 'pickaxe') pickaxeShow(cue.x, cue.y, next);
    else if (cue.kind === 'tsunami') tsunamiShow(next);
    else if (cue.kind === 'cart') cartShow(cue.rows, next);
    else if (cue.kind === 'burst') blockFx(cue.x, cue.y, cue.size);
    else rewindFx();
  },
  isBlocking: () => fx.shows.some(e => e.blocking),
  clear: clearShows,
};
