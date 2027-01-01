/** Архитектор: сцена боя, отклики на события и порядок рисования */
import type { Point } from '../../../../domain/types';
import { REBUILD_MS, WORK_MS } from '../../../../domain/config/modes/legend-architect';
import { drainEvents } from '../../../../domain/arena/battle';
import type { MovedBlock, PlacedBlock } from '../../../../domain/arena/field';
import type { ArchitectBattle, Work } from '../../../../domain/mechanics/legends/architect/architect-works';
import { random, reducedMotion } from '../../../common/dom';
import { drawDamage, drawFlash, drawShockwave, shakeOffset } from '../effects/impact';
import { type Spark, burst, drawSparks, tickSparks } from '../effects/sparks';
import type { LegendScenery, LegendView } from '../legend-view';
import {
  addMotion,
  createMotions,
  easeInOut,
  easeOut,
  mix,
  motionsOf,
  portion,
  progressOf,
  startMotion,
} from '../motion';
import { createBossPainter } from './architect-boss';
import { startDemo } from './architect-demo';
import { createFieldPainter } from './architect-field';
import { CELL, FIELD, VIEW, WORK_COLORS, lineY } from './architect-layout';
import {
  ANGRY_MS,
  BURN_MS,
  CHUNK_MS,
  type Chunk,
  DAMAGE_MS,
  DRAFT_MS,
  GOLD,
  HEAD,
  HURT_MS,
  LOST_MS,
  PLANK_MS,
  THUD_MS,
  WAVE_MS,
  WON_MS,
  type Worked,
  XRAY_MS,
  activeWork,
} from './architect-moments';
import { drawBackdrop, drawCard, drawChunks, drawWords } from './architect-signs';
import type { Brush } from '../../pixi/brush';

type Canvas = Brush;

const DEMO_REST_MS = { draft: 1100, xray: 2200, other: 900 }; // сколько показ стоит после приёма
const HAND_FOLLOW_MS = 90; // за сколько лапа проходит большую часть пути
const DUST = ['#9fb6df', '#dfe9ff', '#6d86b8'],
  SHEETS = ['#3f7ff0', '#eaf3ff', '#6fa8ff'];
function createScene(): LegendScenery<ArchitectBattle> {
  const motions = createMotions(),
    sparks: Spark[] = [],
    hand: Point = [FIELD.x + FIELD.width + 24, 330],
    fieldPainter = createFieldPainter(motions),
    drawBoss = createBossPainter(motions);
  let demo: ArchitectBattle | null = null,
    demoRest = 0,
    wasXray = false;

  const cellCenter = (x: number, y: number): Point => [
    FIELD.x + (x + 0.5) * CELL,
    FIELD.y + (y + 0.5) * CELL,
  ];

  // ---------- события ----------

  function reactToWork({ work, deck }: Worked) {
    startMotion<Worked>(motions, 'act', WORK_MS[work.kind].act, { work, deck });
    if (work.kind === 'demolish') {
      addMotion(motions, 'planks', PLANK_MS, work.cells);
      startMotion(motions, 'shake', 320, 7);
      for (const [x, y] of work.cells)
        burst(sparks, cellCenter(x, y)[0], lineY(y), DUST, { count: 9, speed: 150 });
    }
    if (work.kind === 'shift') startMotion(motions, 'shake', 700, 3);
  }

  function reactToHit(points: number, source: string, at: Point | null) {
    const [x, y] = at ?? [FIELD.width / CELL, 10];
    addMotion<Chunk>(motions, 'chunk', CHUNK_MS, { from: cellCenter(x - 0.5, y), points, source });
  }

  function lookAt(event: ArchitectBattle['events'][number]) {
    if (event.kind === 'drafted') startMotion(motions, 'draft', DRAFT_MS);
    else if (event.kind === 'windup')
      startMotion<Worked>(motions, 'windup', WORK_MS[event.work.kind].windup, { work: event.work, deck: [] });
    else if (event.kind === 'worked') reactToWork(event);
    else if (event.kind === 'fell') startMotion<MovedBlock[]>(motions, 'fall', event.ms, event.blocks);
    else if (event.kind === 'thudded') {
      addMotion<PlacedBlock[]>(motions, 'thud', THUD_MS, event.blocks);
      if (event.rows > 1) startMotion(motions, 'shake', 260, Math.min(8, 1.5 + event.rows));
      for (const { x, y } of event.blocks)
        if (!event.blocks.some(b => b.x === x && b.y === y + 1))
          burst(sparks, cellCenter(x, y)[0], lineY(y), DUST, {
            count: 3 + event.rows,
            speed: 110,
            life: 420,
          });
    } else if (event.kind === 'cleared') {
      addMotion(motions, 'burn', BURN_MS, [...new Set(event.blocks.map(b => b.y))]);
      for (const { x, y } of event.blocks) burst(sparks, ...cellCenter(x, y), GOLD, { count: 2 });
    } else if (event.kind === 'wave') {
      if (event.wave > 1 || event.source === 'collapse')
        startMotion(motions, 'wave', WAVE_MS, { wave: event.wave, lines: event.lines });
    } else if (event.kind === 'damaged') reactToHit(event.points, event.source, event.at);
    else if (event.kind === 'slammed') startMotion(motions, 'shake', 160, 2);
    else if (event.kind === 'phase') startMotion(motions, 'rebuild', REBUILD_MS);
    else if (event.kind === 'won') startMotion(motions, 'won', WON_MS);
    else if (event.kind === 'lost') startMotion(motions, 'lost', LOST_MS);
    else if (event.kind === 'rescued')
      for (const { x, y } of event.blocks) burst(sparks, ...cellCenter(x, y), SHEETS, { count: 2 });
  }

  // обломок долетел: удар по самому Архитектору
  function landChunk(points: number, source: string) {
    const isCollapse = source === 'collapse';
    addMotion(motions, 'damage', DAMAGE_MS, points);
    startMotion(motions, 'hurt', HURT_MS);
    if (isCollapse) startMotion(motions, 'angry', ANGRY_MS);
    startMotion(motions, 'shake', 300, isCollapse ? 8 : 4);
    burst(sparks, ...HEAD, GOLD, { count: isCollapse ? 26 : 12, speed: 240 });
  }

  // ---------- время ----------

  const goal = (battle: ArchitectBattle): Point => {
    const edge = FIELD.x + FIELD.width + 14,
      active = activeWork(motions),
      work = active?.work ?? battle.plan[0]?.work;
    if (!work || battle.status !== 'play') return [edge + 34, 400];
    const isActing = active?.isActing,
      k = active?.k ?? 0;
    if (work.kind === 'shift') {
      const y = FIELD.y + (work.section.top + work.section.rows / 2) * CELL,
        pull = active ? (isActing ? mix(-8, 26, easeOut(k)) : -8 * k) * Math.sign(work.section.dx) : 0;
      return [edge + 4 + pull, y];
    }
    const y = lineY(work.cells[0]?.[1] ?? 10);
    if (work.kind === 'bridge' && active)
      return [edge + (isActing ? mix(-10, 30, easeInOut(k)) : -10 * k) * Math.sign(work.dx), y];
    // крутит ворот, пока леса выезжают
    if (work.kind === 'scaffold' && isActing)
      return [edge + 12 + Math.cos(k * 19) * 10, y + Math.sin(k * 19) * 10];
    if (work.kind === 'demolish' && active) return [edge + 44, y - 40];
    return [edge + Math.sin(motions.time / 300) * 3, y + 3];
  };

  function tick(battle: ArchitectBattle, dt: number) {
    if (demo) {
      startMotion(motions, 'demo', 200); // показ идёт: повтор по кругу подождёт
      const [step] = demo.steps;
      if (step) {
        step.ms -= dt;
        if (step.ms <= 0) demo.steps.shift()!.run();
      } else demoRest -= dt;
      for (const event of drainEvents(demo)) lookAt(event);
      if (demoRest <= 0) demo = null;
    }
    const shown = demo ?? battle,
      target = goal(shown),
      follow = 1 - Math.exp(-dt / HAND_FOLLOW_MS);
    hand[0] += (target[0] - hand[0]) * follow;
    hand[1] += (target[1] - hand[1]) * follow;
    for (const chunk of motionsOf<Chunk>(motions, 'chunk'))
      if (!chunk.data.isLanded && chunk.t + dt * 1.5 >= chunk.ms) {
        chunk.data.isLanded = true;
        landChunk(chunk.data.points, chunk.data.source);
      }
    const active = activeWork(motions);
    if (active?.isActing && !reducedMotion()) grind(active.work, dt);
    if ((progressOf(motions, 'angry') ?? 1) < 0.8 && random(0, 60) < dt)
      for (const side of [-1, 1])
        burst(sparks, HEAD[0] + side * 34, HEAD[1] - 50, ['#ffffff', '#c9d8f5'], {
          count: 2,
          speed: 90,
          life: 500,
        });
    tickSparks(sparks, dt, 420);
  }

  // мост и секция идут со скрежетом: искры там, где трётся
  function grind(work: Work, dt: number) {
    if (random(0, 34) > dt) return;
    if (work.kind === 'bridge') {
      const x = work.dx > 0 ? FIELD.x + FIELD.width : FIELD.x;
      burst(sparks, x, lineY(work.cells[0][1]), GOLD, { count: 4, speed: 200, life: 300, size: 3 });
    }
    if (work.kind === 'shift')
      for (const row of [work.section.top - 1, work.section.top + work.section.rows - 1])
        burst(sparks, FIELD.x + random(0, FIELD.width), lineY(row), ['#ff7ad9', '#ffffff'], {
          count: 3,
          speed: 160,
          life: 300,
          size: 3,
        });
  }

  // ---------- рисование ----------

  // Чем он держит то, что двигает: трос к мосту или пунктир к опоре, на которую показывает
  function drawReach(c: Canvas, battle: ArchitectBattle) {
    const active = activeWork(motions),
      near = battle.plan.find(item => item.locks === 1)?.work,
      work = active?.work ?? near;
    if (battle.status !== 'play' || !work || work.kind === 'shift' || !work.cells.length) return;
    const isPulling = active?.work.kind === 'bridge',
      moved = work.kind === 'bridge' && active?.isActing ? work.dx * easeInOut(active.k) : 0,
      right = Math.max(...work.cells.map(([x]) => x)) + 1 + moved,
      from = FIELD.x + Math.min(right * CELL, FIELD.width),
      y = lineY(work.cells[0][1]) + 1;
    c.save();
    c.strokeStyle = isPulling ? '#c9d6f0' : WORK_COLORS[work.kind] + 'b0';
    c.lineWidth = isPulling ? 3 : 2;
    if (!isPulling) c.setLineDash([3, 6]);
    c.beginPath();
    c.moveTo(from, y);
    c.lineTo(FIELD.x + FIELD.width, y);
    c.lineTo(...hand);
    c.stroke();
    c.restore();
  }

  function draw(c: Canvas, battle: ArchitectBattle) {
    const shown = demo ?? battle,
      [shake] = motionsOf<number>(motions, 'shake');
    drawBackdrop(c, shown);
    c.save();
    if (shake) c.translate(...shakeOffset(shake.t / shake.ms, shake.data));
    c.save();
    c.translate(FIELD.x, FIELD.y);
    fieldPainter.draw(c, shown);
    for (const { t, ms, data } of motionsOf<number[]>(motions, 'burn')) {
      const k = t / ms;
      c.fillStyle = `rgba(255, 240, 168, ${0.9 * (1 - k)})`;
      for (const y of data) c.fillRect(-8 * k, (y + 0.5 * k) * CELL, FIELD.width + 16 * k, CELL * (1 - k));
    }
    c.restore();
    drawReach(c, shown);
    drawBoss(c, shown, hand);
    drawCard(c, shown, shown.steps.length ? null : fieldPainter.currentOutlook(shown));
    drawChunks(c, motions);
    drawSparks(c, sparks);
    const rebuild = progressOf(motions, 'rebuild');
    if (rebuild !== null && rebuild > 0.25)
      drawShockwave(c, HEAD[0] + 30, 300, 330, portion(rebuild, 0.25, 0.75), '#ff7ad9');
    for (const { t, ms, data } of motionsOf<number>(motions, 'damage')) {
      c.save();
      c.translate(HEAD[0] + 110, HEAD[1] - 50);
      c.scale(1.5, 1.5);
      drawDamage(c, 0, 0, data, t / ms, '#ffd23f');
      c.restore();
    }
    drawWords(c, shown, motions);
    c.restore();
    if (rebuild !== null && rebuild > 0.25) {
      // поле не засвечиваем: фигура уже может быть в полёте
      c.translate(FIELD.x + FIELD.width + 2, 0);
      drawFlash(c, VIEW.width, VIEW.height, portion(rebuild, 0.25, 0.6), '#dff0ff');
    }
  }

  function play(battle: ArchitectBattle, id: string) {
    motions.list = [];
    sparks.length = 0;
    demo = startDemo(battle, id);
    demoRest = id === 'draft' || id === 'xray' ? DEMO_REST_MS[id] : DEMO_REST_MS.other;
    if (id === 'xray') startMotion(motions, 'xray', XRAY_MS);
    if (id === 'hurt') reactToHit(24, 'rows', [5, 18]);
    if (id === 'angry') reactToHit(63, 'collapse', [5, 18]);
    if (id === 'rebuild') startMotion(motions, 'rebuild', REBUILD_MS);
    if (id === 'won') startMotion(motions, 'won', WON_MS);
    if (id === 'lost') startMotion(motions, 'lost', LOST_MS);
  }

  return {
    motions,
    react: (_, event) => lookAt(event),
    play,
    tick(battle, dt) {
      if (battle.isXray !== wasXray) {
        wasXray = battle.isXray;
        if (wasXray) startMotion(motions, 'xray', XRAY_MS);
      }
      tick(battle, dt);
    },
    draw,
  };
}

export const architectView: LegendView<ArchitectBattle> = {
  size: VIEW,
  board: { x: FIELD.x, y: FIELD.y, cell: CELL },
  accent: '#7fb2ff',
  moves: [
    { id: 'draft', name: 'Чертит план' },
    { id: 'scaffold', name: 'Раскатывает леса' },
    { id: 'bridge', name: 'Мост отъезжает' },
    { id: 'demolish', name: 'Снос' },
    { id: 'collapse', name: 'Обломки волнами' },
    { id: 'shift', name: 'Сдвиг секции', phases: [1] },
    { id: 'xray', name: 'Рентген чертежа' },
    { id: 'hurt', name: 'Удар по нему' },
    { id: 'angry', name: 'Злится на обрушение' },
    { id: 'rebuild', name: 'Перепланировка', phases: [1] },
    { id: 'won', name: 'Рассыпается на чертежи' },
    { id: 'lost', name: 'Штамп «Под снос»' },
  ],
  createScene,
};
