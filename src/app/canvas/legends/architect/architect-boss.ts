/** Архитектор: поза и настроение по событиям, рассыпание на листы */
import type { Point } from '../../../../domain/types';
import type { ArchitectBattle } from '../../../../domain/mechanics/legends/architect/architect-works';
import { reducedMotion } from '../../../common/dom';
import {
  type Motions,
  easeIn,
  easeInOut,
  easeOut,
  mix,
  motionsOf,
  portion,
  progressOf,
  pulse,
} from '../motion';
import { FIELD, SPRITE, VIEW, toSprite } from './architect-layout';
import { HEAD, activeWork } from './architect-moments';
import { type ArchitectPose, type Mood, SPRITE_H, SPRITE_W, paintArchitect } from './architect-sprite';
import type { Brush } from '../../pixi/brush';

type Canvas = Brush;

const SPRITE_FRAME_MS = 40; // спрайт пиксельный: 25 рисунков в секунду хватает, а кадр дешевле
const TILE = 13; // на такие квадраты распадается спрайт

interface Tile {
  x: number;
  y: number;
  isSheet: boolean; // в квадрате достаточно рисунка, чтобы стать листом; мелочь просто гаснет
}

function sheetTiles(sprite: HTMLCanvasElement) {
  const { data } = sprite.getContext('2d')!.getImageData(0, 0, SPRITE_W, SPRITE_H),
    tiles: Tile[] = [];
  for (let y = 0; y < SPRITE_H; y += TILE)
    for (let x = 0; x < SPRITE_W; x += TILE) {
      let painted = 0;
      for (let i = 0; i < TILE * TILE; i++) {
        const [px, py] = [x + (i % TILE), y + Math.floor(i / TILE)];
        if (px < SPRITE_W && py < SPRITE_H && data[(py * SPRITE_W + px) * 4 + 3]) painted++;
      }
      if (painted) tiles.push({ x, y, isSheet: painted > TILE * 3 });
    }
  return tiles;
}

function drawSheet(c: Canvas, size: number, color: string) {
  const half = size / 2;
  c.fillStyle = '#120c16';
  c.fillRect(-half - 1, -half - 1, size + 2, size + 2);
  c.fillStyle = color;
  c.fillRect(-half, -half, size, size);
  c.fillStyle = '#eaf3ff';
  c.fillRect(5 - half, 6 - half, size - 10, 2);
  c.fillRect(5 - half, 6 - half, 2, size - 14);
  c.fillRect(12 - half, 4, size - 20, 2);
}

export function createBossPainter(motions: Motions) {
  const sprite = Object.assign(document.createElement('canvas'), { width: SPRITE_W, height: SPRITE_H });
  let spriteKey = '',
    spriteFrame = -1,
    tiles: Tile[] | null = null;

  function poseOf(battle: ArchitectBattle, hand: Point): ArchitectPose {
    const isStill = reducedMotion(),
      rebuild = progressOf(motions, 'rebuild'),
      hurt = progressOf(motions, 'hurt'),
      angry = progressOf(motions, 'angry'),
      active = activeWork(motions),
      isMoving = active && (active.work.kind === 'bridge' || active.work.kind === 'shift'),
      k = active?.k ?? 0;
    let mood: Mood = active || progressOf(motions, 'draft') !== null ? 'work' : 'calm';
    if (battle.status === 'lost' || progressOf(motions, 'lost') !== null) mood = 'glad';
    if (angry !== null) mood = 'angry';
    if (hurt !== null && hurt < 0.6) mood = 'hurt';
    if (rebuild !== null) mood = rebuild < 0.3 ? 'hurt' : 'angry';
    let strike: number | null = null;
    if (active?.work.kind === 'demolish') strike = !active.isActing ? easeOut(k) : 1 - easeIn(k);
    else if (motionsOf(motions, 'planks').length) strike = 0;
    const stomp = angry !== null && !isStill ? Math.abs(Math.sin(angry * Math.PI * 5)) : 0;
    const pull = isMoving ? (active.isActing ? pulse(k) * 9 : k * 5) : 0;
    return {
      time: motions.time,
      open: battle.phase > 0 ? (rebuild === null ? 1 : easeInOut(portion(rebuild, 0.25, 0.85))) : 0,
      hand: toSprite(hand),
      isStill,
      mood,
      crouch:
        stomp * 5 +
        (hurt === null ? 0 : pulse(hurt) * 8) +
        (rebuild === null ? 0 : pulse(portion(rebuild, 0, 0.4)) * 12),
      lean: pull + (hurt === null ? 0 : pulse(hurt) * 6),
      hat: (hurt === null ? 0 : pulse(hurt) * 16) + stomp * 6,
      strike,
    };
  }

  function redrawSprite(battle: ArchitectBattle, hand: Point) {
    const frame = Math.floor(motions.time / SPRITE_FRAME_MS),
      key = `${battle.phase}${battle.status}`;
    if (frame === spriteFrame && key === spriteKey) return;
    spriteFrame = frame;
    spriteKey = key;
    const c = sprite.getContext('2d')!;
    c.clearRect(0, 0, SPRITE_W, SPRITE_H);
    paintArchitect(poseOf(battle, hand)).paint(c);
  }

  function draw(c: Canvas, battle: ArchitectBattle, hand: Point) {
    const won = progressOf(motions, 'won') ?? (battle.status === 'won' ? 1 : null);
    c.imageSmoothingEnabled = false;
    redrawSprite(battle, hand);
    if (won !== null) {
      crumble(c, won);
      return;
    }
    if (battle.phase > 0) {
      // лампы светят туда, куда он смотрит, но поле не засвечивают
      const glow = c.createRadialGradient(...HEAD, 10, ...HEAD, 150);
      glow.addColorStop(0, '#ffd86a40');
      glow.addColorStop(1, '#ffd86a00');
      c.fillStyle = glow;
      c.fillRect(FIELD.x + FIELD.width + 2, 0, VIEW.width, 400);
    }
    c.drawImage(sprite, SPRITE.x, SPRITE.y, SPRITE_W * SPRITE.scale, SPRITE_H * SPRITE.scale);
  }

  // Победа: сам рассыпается на листы, сверху вниз, и они ложатся на пол
  function crumble(c: Canvas, k: number) {
    tiles ??= sheetTiles(sprite);
    for (const { x, y, isSheet } of tiles) {
      const wait = 0.12 + (y / SPRITE_H) * 0.38 + (((x * 7 + y * 3) % 11) / 11) * 0.1,
        fall = portion(k, wait, wait + 0.36),
        flat = portion(fall, 0.05, 0.4),
        size = TILE * SPRITE.scale,
        centerX = SPRITE.x + x * SPRITE.scale + size / 2,
        centerY = SPRITE.y + y * SPRITE.scale + size / 2,
        floor = Math.max(centerY, FIELD.y + FIELD.height - 4 - ((x * 5 + y * 3) % 40));
      if (!isSheet && flat >= 1) continue;
      c.save();
      c.translate(
        centerX + Math.sin(fall * 9 + x) * 26 * pulse(fall),
        mix(centerY, floor, easeIn(fall) * 0.6 + fall * 0.4),
      );
      c.rotate(Math.sin(fall * 7 + y) * pulse(fall) + (((x + y) % 5) - 2) * 0.12 * fall);
      c.scale(1, mix(1, 0.4, fall));
      c.globalAlpha = 1 - flat;
      c.drawImage(sprite, x, y, TILE, TILE, -size / 2, -size / 2, size, size);
      if (isSheet) {
        c.globalAlpha = flat;
        drawSheet(c, size, (x + y) % 2 ? '#3f7ff0' : '#2f6fe0');
      }
      c.restore();
    }
  }

  return draw;
}
