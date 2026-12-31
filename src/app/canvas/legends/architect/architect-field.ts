/** Архитектор: поле боя, блоки в движении, опора и чертёж поверх них */
import type { Point } from '../../../../domain/types';
import { type MovedBlock, type PlacedBlock, cellIndex } from '../../../../domain/arena/field';
import { fullLines } from '../../../../domain/arena/lines';
import { isInSection } from '../../../../domain/arena/mechanics/section-shift';
import { type Outlook, outlookOf } from '../../../../domain/mechanics/legends/architect/architect-outlook';
import type { ArchitectBattle, Work } from '../../../../domain/mechanics/legends/architect/architect-works';
import { reducedMotion } from '../../../common/dom';
import {
  type BlockPose,
  drawBlocks,
  drawFlyer,
  drawLanding,
  drawPosedBlock,
  drawWell,
} from '../arena-painter';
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
import { drawDeck, drawGhosts, drawPlan, drawSection, drawXray, sketchBlocks } from './architect-blueprint';
import { CELL, FIELD } from './architect-layout';
import { type ActiveWork, activeWork } from './architect-moments';
import type { Brush } from '../../pixi/brush';

type Canvas = Brush;

const STILL_TIME = 450; // в этот миг ни одна риска не погашена

export function createFieldPainter(motions: Motions) {
  let outlook: Outlook | null = null,
    outlookKey = '';

  // Без лишнего движения мигание и бегущие стрелки замирают в видимом положении
  const clock = () => (reducedMotion() ? STILL_TIME : motions.time);

  // предсказание дорогое для каждого кадра и меняется, только когда меняется поле или место посадки
  function currentOutlook(battle: ArchitectBattle) {
    const { flyer } = battle;
    const key = [
      battle.moves,
      battle.plan.map(p => `${p.work.kind}${p.locks}`),
      flyer && [flyer.id, flyer.x, flyer.y, flyer.m],
      battle.field.blocks.map(row => row.map(b => (b ? b.piece : '')).join(',')),
    ].join('|');
    if (key !== outlookKey) {
      outlook = outlookOf(battle);
      outlookKey = key;
    }
    return outlook;
  }

  function poser(battle: ArchitectBattle) {
    const [fall] = motionsOf<MovedBlock[]>(motions, 'fall'),
      thuds = motionsOf<PlacedBlock[]>(motions, 'thud'),
      active = activeWork(motions),
      falling = new Set(fall?.data.map(b => cellIndex(battle.field, b.x, b.y))),
      shiftX = sectionOffset(active);
    return (x: number, y: number): BlockPose | null => {
      if (falling.has(cellIndex(battle.field, x, y))) return { dy: fall.t / fall.ms - 1 };
      const work = active?.work;
      if (work?.kind === 'shift' && isInSection(work.section, y)) return { dx: shiftX };
      const thud = thuds.find(m => m.data.some(b => b.x === x && b.y === y));
      if (thud && !reducedMotion()) {
        const squash = pulse(thud.t / thud.ms) * 0.16;
        return { scaleX: 1 + squash * 0.5, scaleY: 1 - squash, dy: squash / 2 };
      }
      // подпорки выбиты: груз на опоре дрожит
      if (active && !active.isActing && work?.kind === 'demolish' && !reducedMotion())
        if (work.cells.some(([dx, dy]) => dx === x && y <= dy && y > dy - 4))
          return { dx: Math.sin(motions.time / 22 + y) * 0.03 };
      return null;
    };
  }

  // Сдвиг полосы в клетках: сначала тянет назад, потом рывок и щелчок на место
  function sectionOffset(active: ActiveWork | null) {
    if (active?.work.kind !== 'shift') return 0;
    const { dx } = active.work.section,
      { k } = active;
    if (!active.isActing)
      return -dx * (0.14 * easeOut(k) + (reducedMotion() ? 0 : Math.sin(active.t / 24) * 0.02));
    const move = easeInOut(portion(k, 0, 0.72)),
      click = reducedMotion() ? 0 : pulse(portion(k, 0.72, 1)) * 0.08;
    return dx * (mix(-1.14, 0, move) + click);
  }

  function drawWorkDeck(c: Canvas, battle: ArchitectBattle) {
    const active = activeWork(motions);
    if (!active || active.work.kind === 'shift') {
      const plan = battle.plan.find(p => p.locks === 1)?.work.kind;
      const blink = 0.45 + 0.35 * Math.sin(clock() / 170);
      drawDeck(c, battle.deck, {
        danger: battle.plan.some(p => p.work.kind === 'demolish')
          ? plan === 'demolish'
            ? blink + 0.2
            : 0.45
          : 0,
        isRolling: battle.plan.some(p => p.work.kind === 'bridge'),
      });
      return;
    }
    const { work, deck, k, isActing } = active;
    c.save();
    c.beginPath();
    c.rect(0, 0, FIELD.width, FIELD.height);
    c.clip();
    if (work.kind === 'scaffold' && isActing && deck.length) {
      // раскатывается от своей стены, к концу чуть пружинит
      const left = Math.min(...deck.map(([x]) => x)) * CELL,
        right = (Math.max(...deck.map(([x]) => x)) + 1) * CELL,
        hidden = (1 - easeOut(k)) * (right - left);
      drawDeck(c, deck, { shift: left === 0 ? -hidden : hidden });
      const edge = left === 0 ? right - hidden : left + hidden;
      c.fillStyle = '#ffc928';
      c.fillRect(edge - 5, (deck[0][1] + 1) * CELL - 7, 10, 16);
    } else if (work.kind === 'bridge') {
      const jolt = reducedMotion() ? 0 : Math.sin(active.t / 18) * 1.5;
      const shift = isActing ? mix(-6, Math.abs(work.dx) * CELL, easeInOut(k)) + jolt * (1 - k) : -6 * k;
      drawDeck(c, work.cells, { shift: shift * Math.sign(work.dx), isRolling: true });
    } else if (work.kind === 'demolish' && !isActing)
      drawDeck(c, work.cells, {
        danger: reducedMotion() || Math.sin(active.t / 45) > 0 ? 1 : 0.2,
        shift: reducedMotion() ? 0 : Math.sin(active.t / 19) * 2 * k,
      });
    c.restore();
  }

  // куски снесённой опоры разлетаются и гаснут
  function drawPlanks(c: Canvas) {
    for (const { t, ms, data } of motionsOf<Point[]>(motions, 'planks')) {
      const k = t / ms;
      data.forEach(([x, y], i) => {
        const side = i - (data.length - 1) / 2;
        c.save();
        c.globalAlpha = 1 - easeIn(k);
        c.translate((x + 0.5) * CELL + side * 26 * k, (y + 1) * CELL + 260 * k * k - 30 * k);
        c.rotate(side * 1.6 * k);
        c.translate(-(x + 0.5) * CELL, -(y + 1) * CELL);
        drawDeck(c, [[x, y]], { danger: 1 });
        c.restore();
      });
    }
  }

  // Блоки, которые уходят за край: с другой стороны они уже появились
  function drawWrapped(c: Canvas, { field }: ArchitectBattle) {
    const active = activeWork(motions);
    if (active?.work.kind !== 'shift' || !active.isActing) return;
    const { section } = active.work,
      isRight = section.dx > 0;
    for (let y = section.top; y < section.top + section.rows; y++) {
      const block = field.blocks[y][isRight ? 0 : field.width - 1];
      if (block)
        drawPosedBlock(c, isRight ? field.width : -1, y, block.look, CELL, {
          dx: sectionOffset(active),
          alpha: 1 - easeInOut(active.k),
        });
    }
  }

  function draw(c: Canvas, battle: ArchitectBattle) {
    const { field, plan } = battle,
      active = activeWork(motions),
      lost = battle.status === 'lost' ? 1 : null,
      lostK = progressOf(motions, 'lost') ?? lost;
    drawWell(c, field, CELL, '#081227');
    c.fillStyle = '#7fb2ff14';
    for (let y = 5; y < field.height; y += 5) c.fillRect(0, y * CELL - 1, FIELD.width, 1);
    const offset = sectionOffset(active) * CELL;
    if (active?.work.kind === 'shift')
      drawSection(c, active.work.section, clock(), 1, active.isActing ? 0 : offset);
    drawWrapped(c, battle);
    drawBlocks(c, field, CELL, poser(battle));
    if (lostK !== null) sketchBlocks(c, field, portion(lostK, 0.15, 0.75));
    // готовые ряды накаляются, пока не исчезли
    c.fillStyle = `rgba(255, 240, 168, ${0.35 + 0.25 * Math.sin(clock() / 40)})`;
    if (!motionsOf(motions, 'fall').length)
      for (const y of fullLines(field)) c.fillRect(0, y * CELL, FIELD.width, CELL);
    drawWorkDeck(c, battle);
    drawPlanks(c);
    if (battle.status !== 'play' || lostK !== null) return;

    const isDrafting = progressOf(motions, 'draft'),
      isQuiet = !active && !battle.steps.length;
    if (isQuiet || isDrafting !== null)
      drawPlan(c, field, plan, clock(), easeInOut(portion(isDrafting ?? 1, 0, 0.85)));
    if (active && !active.isActing && active.work.kind === 'scaffold')
      drawPlan(c, field, [{ work: active.work, locks: 1, notice: 1 }], clock(), 1);
    const seen = isQuiet ? currentOutlook(battle) : null,
      scan = progressOf(motions, 'xray') ?? 1;
    if (seen && battle.isXray) drawXray(c, seen, easeOut(scan));
    drawLanding(c, battle, CELL);
    if (seen && !battle.isXray && isDrafting === null) drawGhosts(c, seen, clock());
    if (battle.flyer) drawFlyer(c, battle.flyer, CELL);
    if (isDrafting !== null) drawPencil(c, plan[0]?.work, easeInOut(portion(isDrafting, 0, 0.85)));
  }

  // карандаш сам летит по линии, которую чертит
  function drawPencil(c: Canvas, work: Work | undefined, k: number) {
    if (!work || k >= 1) return;
    const cells = work.kind === 'shift' ? [] : work.cells,
      left = cells.length ? Math.min(...cells.map(([x]) => x)) * CELL : 0,
      x = left + (cells.length ? cells.length * CELL : FIELD.width) * k,
      y = work.kind === 'shift' ? work.section.top * CELL : ((cells[0]?.[1] ?? 0) + 1) * CELL;
    c.save();
    c.translate(x, y);
    c.rotate(-0.6 + Math.sin(clock() / 30) * 0.08);
    c.fillStyle = '#120c16';
    c.fillRect(-4, -46, 10, 42);
    c.fillStyle = '#e5484f';
    c.fillRect(-2, -44, 6, 30);
    c.fillStyle = '#ffe6bd';
    c.fillRect(-2, -14, 6, 7);
    c.fillStyle = '#ffffff';
    c.fillRect(0, -7, 2, 7);
    c.restore();
  }

  return { draw, currentOutlook };
}
