/** Архитектор: сцена боя, отклики на события и порядок рисования */
import type { Point } from '../../../../domain/types';
import { REBUILD_MS, WORK_MS } from '../../../../domain/config/modes/legend-architect';
import { drainEvents } from '../../../../domain/arena/battle';
import type { MovedBlock, PlacedBlock } from '../../../../domain/arena/field';
import { fullLines } from '../../../../domain/arena/lines';
import { isInSection } from '../../../../domain/arena/mechanics/section-shift';
import { type Outlook, outlookOf } from '../../../../domain/mechanics/legends/architect/architect-outlook';
import type { ArchitectBattle, Work } from '../../../../domain/mechanics/legends/architect/architect-works';
import { DISPLAY_FONT } from '../../../common/fonts';
import { random, reducedMotion } from '../../../common/dom';
import {
  type BlockPose,
  drawBlocks,
  drawFlyer,
  drawLanding,
  drawPosedBlock,
  drawWell,
} from '../arena-painter';
import { drawDamage, drawFlash, drawShockwave, shakeOffset } from '../effects/impact';
import { type Spark, burst, drawSparks, tickSparks } from '../effects/sparks';
import type { LegendScenery, LegendView } from '../legend-view';
import {
  addMotion,
  createMotions,
  easeIn,
  easeInOut,
  easeOut,
  mix,
  motionsOf,
  portion,
  progressOf,
  pulse,
  startMotion,
} from '../motion';
import {
  drawCuts,
  drawDeck,
  drawGhosts,
  drawPlan,
  drawSection,
  drawXray,
  sketchBlocks,
} from './architect-blueprint';
import { startDemo } from './architect-demo';
import { CELL, FIELD, SPRITE, VIEW, WORK_COLORS, WORK_NAMES, lineY, toSprite } from './architect-layout';
import { type ArchitectPose, type Mood, SPRITE_H, SPRITE_W, paintArchitect } from './architect-sprite';

type Canvas = CanvasRenderingContext2D;

const DRAFT_MS = 900,
  THUD_MS = 260,
  BURN_MS = 380,
  CHUNK_MS = 460,
  HURT_MS = 480,
  ANGRY_MS = 1300,
  DAMAGE_MS = 950,
  WAVE_MS = 900,
  XRAY_MS = 420,
  WON_MS = 3200,
  LOST_MS = 2400,
  PLANK_MS = 700;
const DEMO_REST_MS = { draft: 1100, xray: 2200, other: 900 }; // сколько показ стоит после приёма
const HAND_FOLLOW_MS = 90; // за сколько лапа проходит большую часть пути
const SPRITE_FRAME_MS = 40; // спрайт пиксельный: 25 рисунков в секунду хватает, а кадр дешевле
const GOLD = ['#ffd23f', '#fff0a8', '#ff9a3c'],
  DUST = ['#9fb6df', '#dfe9ff', '#6d86b8'],
  SHEETS = ['#3f7ff0', '#eaf3ff', '#6fa8ff'];
const HEAD: Point = [444, 200]; // куда летят обломки

interface Worked {
  work: Work;
  deck: Point[];
}

function createScene(): LegendScenery<ArchitectBattle> {
  const motions = createMotions(),
    sparks: Spark[] = [],
    hand: Point = [FIELD.x + FIELD.width + 24, 330],
    sprite = Object.assign(document.createElement('canvas'), { width: SPRITE_W, height: SPRITE_H });
  let demo: ArchitectBattle | null = null,
    demoRest = 0,
    spriteKey = '',
    spriteFrame = -1,
    outlook: Outlook | null = null,
    outlookKey = '';

  const cellCenter = (x: number, y: number): Point => [
    FIELD.x + (x + 0.5) * CELL,
    FIELD.y + (y + 0.5) * CELL,
  ];
  const activeWork = () => motionsOf<Worked>(motions, 'act')[0] ?? motionsOf<Worked>(motions, 'windup')[0];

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
    addMotion(motions, 'chunk', CHUNK_MS, { from: cellCenter(x - 0.5, y), points, source });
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
      active = activeWork(),
      work = active?.data.work ?? battle.plan[0]?.work;
    if (!work || battle.status !== 'play') return [edge + 34, 400];
    const isActing = active?.id === 'act',
      k = active ? active.t / active.ms : 0;
    if (work.kind === 'shift') {
      const y = FIELD.y + (work.section.top + work.section.rows / 2) * CELL,
        pull = active ? (isActing ? mix(-8, 26, easeOut(k)) : -8 * k) * Math.sign(work.section.dx) : 0;
      return [edge + 4 + pull, y];
    }
    const y = lineY(work.cells[0]?.[1] ?? 10);
    if (work.kind === 'bridge' && active)
      return [edge + (isActing ? mix(-10, 30, easeInOut(k)) : -10 * k) * Math.sign(work.dx), y];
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
    for (const chunk of motionsOf<{ points: number; source: string; isLanded?: boolean }>(motions, 'chunk'))
      if (!chunk.data.isLanded && chunk.t + dt * 1.5 >= chunk.ms) {
        chunk.data.isLanded = true;
        landChunk(chunk.data.points, chunk.data.source);
      }
    const [act] = motionsOf<Worked>(motions, 'act');
    if (act && !reducedMotion()) grind(act.data.work, dt);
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

  function poser(battle: ArchitectBattle) {
    const [fall] = motionsOf<MovedBlock[]>(motions, 'fall'),
      thuds = motionsOf<PlacedBlock[]>(motions, 'thud'),
      active = activeWork(),
      falling = new Set(fall?.data.map(b => b.y * FIELD.width + b.x)),
      shiftX = sectionOffset(active);
    return (x: number, y: number): BlockPose | null => {
      if (falling.has(y * FIELD.width + x)) return { dy: fall.t / fall.ms - 1 };
      const work = active?.data.work;
      if (work?.kind === 'shift' && isInSection(work.section, y)) return { dx: shiftX };
      const thud = thuds.find(m => m.data.some(b => b.x === x && b.y === y));
      if (thud && !reducedMotion()) {
        const squash = pulse(thud.t / thud.ms) * 0.16;
        return { scaleX: 1 + squash * 0.5, scaleY: 1 - squash, dy: squash / 2 };
      }
      // подпорки выбиты: груз на опоре дрожит
      if (active?.id === 'windup' && work?.kind === 'demolish' && !reducedMotion())
        if (work.cells.some(([dx, dy]) => dx === x && y <= dy && y > dy - 4))
          return { dx: Math.sin(motions.time / 22 + y) * 0.03 };
      return battle.status === 'lost' ? { alpha: 1 } : null;
    };
  }

  // Сдвиг полосы в клетках: сначала тянет назад, потом рывок и щелчок на место
  function sectionOffset(active: ReturnType<typeof activeWork>) {
    if (active?.data.work.kind !== 'shift') return 0;
    const { dx } = active.data.work.section,
      k = active.t / active.ms;
    if (active.id === 'windup')
      return -dx * (0.14 * easeOut(k) + (reducedMotion() ? 0 : Math.sin(active.t / 24) * 0.02));
    const move = easeInOut(portion(k, 0, 0.72)),
      click = reducedMotion() ? 0 : pulse(portion(k, 0.72, 1)) * 0.08;
    return dx * (mix(-1.14, 0, move) + click);
  }

  function drawWorkDeck(c: Canvas, battle: ArchitectBattle) {
    const active = activeWork();
    if (!active || active.data.work.kind === 'shift') {
      const plan = battle.plan.find(p => p.locks === 1)?.work.kind;
      const blink = 0.45 + 0.35 * Math.sin(motions.time / 170);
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
    const { work, deck } = active.data,
      k = active.t / active.ms,
      isActing = active.id === 'act';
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
        danger: Math.sin(active.t / 45) > 0 ? 1 : 0.2,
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

  // Блоки, которые уходят за край и появляются с другой стороны
  function drawWrapped(c: Canvas, battle: ArchitectBattle) {
    const [act] = motionsOf<Worked>(motions, 'act');
    if (act?.data.work.kind !== 'shift') return;
    const { section } = act.data.work,
      { field } = battle,
      isRight = section.dx > 0,
      column = isRight ? 0 : field.width - 1, // сюда они пришли
      offset = sectionOffset(act);
    for (let y = section.top; y < section.top + section.rows; y++) {
      const block = field.blocks[y][column];
      if (!block) continue;
      drawPosedBlock(c, isRight ? field.width : -1, y, block.look, CELL, {
        dx: offset,
        alpha: 1 - easeInOut(Math.min(1, act.t / act.ms)),
      });
    }
  }

  function drawField(c: Canvas, battle: ArchitectBattle) {
    const { field, plan } = battle,
      active = activeWork(),
      lost = battle.status === 'lost' ? 1 : null,
      lostK = progressOf(motions, 'lost') ?? lost;
    drawWell(c, field, CELL, '#081227');
    c.fillStyle = '#7fb2ff14';
    for (let y = 5; y < field.height; y += 5) c.fillRect(0, y * CELL - 1, FIELD.width, 1);
    const offset = sectionOffset(active) * CELL;
    if (active?.data.work.kind === 'shift')
      drawSection(c, active.data.work.section, motions.time, 1, active.id === 'act' ? 0 : offset);
    drawWrapped(c, battle);
    drawBlocks(c, field, CELL, poser(battle));
    if (lostK !== null) sketchBlocks(c, field, portion(lostK, 0.15, 0.75));
    // готовые ряды накаляются, пока не исчезли
    c.fillStyle = `rgba(255, 240, 168, ${0.35 + 0.25 * Math.sin(motions.time / 40)})`;
    for (const y of fullLines(field)) c.fillRect(0, y * CELL, FIELD.width, CELL);
    drawWorkDeck(c, battle);
    drawPlanks(c);
    if (battle.status !== 'play' || lostK !== null) return;

    const isDrafting = progressOf(motions, 'draft'),
      isQuiet = !active && !battle.steps.length;
    if (isQuiet || isDrafting !== null)
      drawPlan(c, field, plan, motions.time, easeInOut(portion(isDrafting ?? 1, 0, 0.85)), 0);
    if (active?.id === 'windup' && active.data.work.kind === 'scaffold')
      drawPlan(c, field, [{ work: active.data.work, locks: 1, notice: 1 }], motions.time, 1, 0);
    if (active?.id === 'windup' && active.data.work.kind === 'shift') drawCuts(c, [], motions.time);
    const seen = isQuiet ? currentOutlook(battle) : null,
      scan = progressOf(motions, 'xray') ?? 1;
    if (seen && battle.isXray) drawXray(c, seen, easeOut(scan));
    drawLanding(c, battle, CELL);
    if (seen && !battle.isXray && isDrafting === null) drawGhosts(c, seen, motions.time);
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
    c.rotate(-0.6 + Math.sin(motions.time / 30) * 0.08);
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

  function drawBackdrop(c: Canvas, battle: ArchitectBattle) {
    const isRebuilt = battle.phase > 0;
    c.fillStyle = isRebuilt ? '#17205a' : '#0f2350';
    c.fillRect(0, 0, VIEW.width, VIEW.height);
    c.fillStyle = '#ffffff0a';
    for (let x = 6; x < VIEW.width; x += 15) c.fillRect(x, 0, 1, VIEW.height);
    for (let y = 5; y < VIEW.height; y += 15) c.fillRect(0, y, VIEW.width, 1);
    c.fillStyle = '#ffffff14';
    for (let x = 6; x < VIEW.width; x += 75) c.fillRect(x, 0, 1, VIEW.height);
    for (let y = 5; y < VIEW.height; y += 75) c.fillRect(0, y, VIEW.width, 1);
    c.fillStyle = '#0a1736';
    c.fillRect(0, FIELD.y + FIELD.height, VIEW.width, 20);
    c.fillStyle = '#dff0ff';
    c.fillRect(0, FIELD.y + FIELD.height, VIEW.width, 2);
    c.strokeStyle = '#dff0ff';
    c.lineWidth = 2;
    c.strokeRect(FIELD.x - 2, FIELD.y - 2, FIELD.width + 4, FIELD.height + 4);
  }

  // Табличка: что объявлено, через сколько укладок и сколько рядов соберётся
  function drawCard(c: Canvas, battle: ArchitectBattle) {
    if (battle.status !== 'play' || !battle.plan.length) return;
    const seen = !battle.steps.length ? currentOutlook(battle) : null,
      height = 14 + battle.plan.length * 24;
    c.fillStyle = '#120c16';
    c.fillRect(352, 10, 300, height + 4);
    c.fillStyle = '#1c489f';
    c.fillRect(354, 12, 296, height);
    c.fillStyle = '#6fa8ff';
    c.fillRect(354, 12, 296, 2);
    c.textBaseline = 'middle';
    c.font = `12px ${DISPLAY_FONT}`;
    battle.plan.forEach(({ work, locks, notice }, i) => {
      const y = 32 + i * 24,
        side = work.kind === 'bridge' ? work.dx : work.kind === 'shift' ? work.section.dx : 0;
      c.textAlign = 'left';
      c.fillStyle = WORK_COLORS[work.kind];
      c.fillText(WORK_NAMES[work.kind] + (side ? (side > 0 ? ' >>' : ' <<') : ''), 366, y);
      for (let n = 0; n < notice; n++) {
        c.globalAlpha = n < locks ? 1 : 0.2;
        c.fillRect(486 + n * 10, y - 8, 5, 14);
      }
      c.globalAlpha = 1;
      if (!seen?.works.includes(work) || !seen.lines || seen.works.at(-1) !== work) return;
      c.textAlign = 'right';
      c.fillStyle = '#ffd23f';
      c.fillText(`РЯДЫ ${seen.lines}`, 642, y);
    });
  }

  function poseOf(battle: ArchitectBattle): ArchitectPose {
    const rebuild = progressOf(motions, 'rebuild'),
      hurt = progressOf(motions, 'hurt'),
      angry = progressOf(motions, 'angry'),
      active = activeWork(),
      isMoving = active && (active.data.work.kind === 'bridge' || active.data.work.kind === 'shift'),
      k = active ? active.t / active.ms : 0;
    let mood: Mood = active || progressOf(motions, 'draft') !== null ? 'work' : 'calm';
    if (battle.status === 'lost' || progressOf(motions, 'lost') !== null) mood = 'glad';
    if (angry !== null) mood = 'angry';
    if (hurt !== null && hurt < 0.6) mood = 'hurt';
    if (rebuild !== null) mood = rebuild < 0.3 ? 'hurt' : 'angry';
    let strike: number | null = null;
    if (active?.data.work.kind === 'demolish') strike = active.id === 'windup' ? easeOut(k) : 1 - easeIn(k);
    else if (motionsOf(motions, 'planks').length) strike = 0;
    const stomp = angry !== null ? Math.abs(Math.sin(angry * Math.PI * 5)) : 0;
    const pull = isMoving ? (active.id === 'act' ? pulse(k) * 9 : k * 5) : 0;
    return {
      time: motions.time,
      open: battle.phase > 0 ? (rebuild === null ? 1 : easeInOut(portion(rebuild, 0.25, 0.85))) : 0,
      hand: toSprite(hand),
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

  function redrawSprite(battle: ArchitectBattle) {
    const frame = Math.floor(motions.time / SPRITE_FRAME_MS),
      key = `${battle.phase}${battle.status}${demo ? 'd' : ''}`;
    if (frame === spriteFrame && key === spriteKey) return;
    spriteFrame = frame;
    spriteKey = key;
    const c = sprite.getContext('2d')!;
    c.clearRect(0, 0, SPRITE_W, SPRITE_H);
    paintArchitect(poseOf(battle)).paint(c);
  }

  function drawBoss(c: Canvas, battle: ArchitectBattle) {
    const won = progressOf(motions, 'won') ?? (battle.status === 'won' ? 1 : null);
    c.imageSmoothingEnabled = false;
    redrawSprite(battle);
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
      c.fillRect(FIELD.x + FIELD.width + 2, 0, 330, 400);
    }
    c.drawImage(sprite, SPRITE.x, SPRITE.y, SPRITE_W * SPRITE.scale, SPRITE_H * SPRITE.scale);
  }

  // Победа: сам рассыпается на листы, сверху вниз, и они ложатся на пол
  function crumble(c: Canvas, k: number) {
    const tile = 13;
    for (let y = 0; y < SPRITE_H; y += tile)
      for (let x = 0; x < SPRITE_W; x += tile) {
        const wait = 0.12 + (y / SPRITE_H) * 0.38 + (((x * 7 + y * 3) % 11) / 11) * 0.1,
          fall = portion(k, wait, wait + 0.36),
          flat = portion(fall, 0.05, 0.4),
          sway = Math.sin(fall * 9 + x) * 26 * pulse(fall),
          floor = FIELD.y + FIELD.height - 4 - ((x * 5 + y) % 26),
          startX = SPRITE.x + x * SPRITE.scale,
          startY = SPRITE.y + y * SPRITE.scale,
          size = tile * SPRITE.scale;
        const isEmpty = !sheetTiles()[(y / tile) * Math.ceil(SPRITE_W / tile) + x / tile];
        if (isEmpty) continue;
        c.save();
        c.translate(
          startX + size / 2 + sway,
          mix(startY + size / 2, Math.max(startY + size / 2, floor), easeIn(fall) * 0.6 + fall * 0.4),
        );
        c.rotate(Math.sin(fall * 7 + y) * pulse(fall) + (((x + y) % 5) - 2) * 0.1 * fall);
        c.scale(1, mix(1, 0.3, fall));
        c.globalAlpha = 1 - flat;
        c.drawImage(sprite, x, y, tile, tile, -size / 2, -size / 2, size, size);
        c.globalAlpha = flat;
        c.fillStyle = '#120c16';
        c.fillRect(-size / 2 - 1, -size / 2 - 1, size + 2, size + 2);
        c.fillStyle = (x + y) % 2 ? '#3f7ff0' : '#2f6fe0';
        c.fillRect(-size / 2, -size / 2, size, size);
        c.fillStyle = '#eaf3ff';
        c.fillRect(-size / 2 + 5, -size / 2 + 6, size - 10, 2);
        c.fillRect(-size / 2 + 5, -size / 2 + 6, 2, size - 14);
        c.fillRect(-size / 2 + 12, 4, size - 20, 2);
        c.restore();
      }
  }

  // какие квадраты спрайта не пустые; считаем один раз на победу
  let tiles: boolean[] | null = null;
  function sheetTiles() {
    if (tiles) return tiles;
    const tile = 13,
      { data } = sprite.getContext('2d')!.getImageData(0, 0, SPRITE_W, SPRITE_H),
      columns = Math.ceil(SPRITE_W / tile);
    tiles = Array.from({ length: columns * Math.ceil(SPRITE_H / tile) }, (_, i) => {
      const left = (i % columns) * tile,
        top = Math.floor(i / columns) * tile;
      let painted = 0;
      for (let y = top; y < Math.min(top + tile, SPRITE_H); y++)
        for (let x = left; x < Math.min(left + tile, SPRITE_W); x++)
          if (data[(y * SPRITE_W + x) * 4 + 3]) painted++;
      return painted > tile * 3;
    });
    return tiles;
  }

  function drawChunks(c: Canvas) {
    for (const { t, ms, data } of motionsOf<{ from: Point; points: number }>(motions, 'chunk')) {
      const k = t / ms;
      for (let i = 0; i < 6; i++) {
        const late = portion(k, i * 0.05, 0.75 + i * 0.05),
          x = mix(data.from[0] + (i - 3) * 34, HEAD[0], easeIn(late)),
          y = mix(data.from[1], HEAD[1], late) - pulse(late) * (60 + i * 9),
          size = 14 - i;
        c.fillStyle = '#120c16';
        c.fillRect(x - size / 2 - 2, y - size / 2 - 2, size + 4, size + 4);
        c.fillStyle = GOLD[i % GOLD.length];
        c.fillRect(x - size / 2, y - size / 2, size, size);
      }
    }
  }

  function drawWords(c: Canvas, battle: ArchitectBattle) {
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.lineWidth = 6;
    c.strokeStyle = '#120c16';
    for (const { t, ms, data } of motionsOf<{ wave: number; lines: number }>(motions, 'wave')) {
      const k = t / ms;
      c.save();
      c.globalAlpha = Math.min(1, (1 - k) * 3);
      c.translate(FIELD.x + FIELD.width / 2, 150 - 20 * easeOut(k));
      const size = 1 + 0.5 * (1 - easeOut(portion(k, 0, 0.25)));
      c.scale(size, size);
      c.font = `${14 + data.wave * 3}px ${DISPLAY_FONT}`;
      c.fillStyle = data.wave > 1 ? '#ff9a3c' : '#ffd23f';
      c.strokeText(`ВОЛНА ${data.wave}`, 0, 0);
      c.fillText(`ВОЛНА ${data.wave}`, 0, 0);
      c.restore();
    }
    const lost = progressOf(motions, 'lost') ?? (battle.status === 'lost' ? 1 : null);
    if (lost === null || lost < 0.72) return;
    const slam = easeIn(1 - portion(lost, 0.72, 0.82));
    c.save();
    c.translate(FIELD.x + FIELD.width / 2, 300);
    c.rotate(-0.22);
    c.scale(1 + slam * 2, 1 + slam * 2);
    c.globalAlpha = 1 - slam * 0.7;
    c.font = `26px ${DISPLAY_FONT}`;
    c.fillStyle = '#120c16e0';
    c.fillRect(-128, -32, 256, 64);
    c.strokeStyle = '#ff5a3c';
    c.lineWidth = 5;
    c.strokeRect(-122, -26, 244, 52);
    c.fillStyle = '#ff5a3c';
    c.fillText('ПОД СНОС', 2, 2);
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
    drawField(c, shown);
    for (const { t, ms, data } of motionsOf<number[]>(motions, 'burn')) {
      const k = t / ms;
      c.fillStyle = `rgba(255, 240, 168, ${0.9 * (1 - k)})`;
      for (const y of data) c.fillRect(-8 * k, (y + 0.5 * k) * CELL, FIELD.width + 16 * k, CELL * (1 - k));
    }
    c.restore();
    drawBoss(c, shown);
    drawCard(c, shown);
    drawChunks(c);
    drawSparks(c, sparks);
    const rebuild = progressOf(motions, 'rebuild');
    if (rebuild !== null && rebuild > 0.25)
      drawShockwave(c, HEAD[0] + 30, 300, 330, portion(rebuild, 0.25, 0.75), '#ff7ad9');
    for (const { t, ms, data } of motionsOf<number>(motions, 'damage'))
      drawDamage(c, HEAD[0] + 60, HEAD[1] - 60, data, t / ms, '#ffd23f');
    drawWords(c, shown);
    c.restore();
    if (rebuild !== null)
      drawFlash(
        c,
        VIEW.width,
        VIEW.height,
        portion(rebuild, 0.25, 0.6),
        rebuild < 0.25 ? '#ffffff00' : '#dff0ff',
      );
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

  let wasXray = false;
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
