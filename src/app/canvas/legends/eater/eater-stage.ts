/** Пожиратель фигур: что помнит картинка между кадрами и как событие превращается в анимацию */
import type { Point } from '../../../../domain/types';
import { reducedMotion } from '../../../common/dom';
import { EATER, EATER_LEFTOVERS, EATER_MS } from '../../../../domain/config/modes/legend-eater';
import { COLORS, PIECE } from '../../../../domain/config/shared/piece-shapes';
import type { Direction } from '../../../../domain/arena/direction';
import { NO_PIECE, type PlacedBlock } from '../../../../domain/arena/field';
import { flyerCells } from '../../../../domain/arena/flight';
import { nearestBlocks } from '../../../../domain/arena/mechanics/bite-blocks';
import { bodyCenter } from '../../../../domain/arena/mechanics/body-in-field';
import { breakOutCells } from '../../../../domain/arena/mechanics/break-out';
import { trapMarks } from '../../../../domain/arena/mechanics/side-trap';
import { landDrops } from '../../../../domain/arena/mechanics/column-drops';
import type { CommonEvent } from '../../../../domain/arena/battle';
import {
  DIGEST_PHASE,
  type EaterBattle,
  type EaterEvent,
  foresee,
} from '../../../../domain/mechanics/legends/eater/eater-state';
import { type Spark, burst, tickSparks } from '../effects/sparks';
import type { LegendMove } from '../legend-view';
import { type Motions, addMotion, createMotions, progressOf, startMotion, stopMotion } from '../motion';

export const CELL = 30;
export const FUR_COLORS = [
  ['#a8447a', '#d9709f', '#6f2752'],
  ['#7f9c43', '#b3cd64', '#4d6529'],
];

// длительность того, чего бой не ждёт
const LOOK_MS = {
  open: 700,
  lick: 1900,
  grew: 420,
  shed: 800,
  freed: 750,
  rumble: 1700,
  win: 1900,
  lose: 2400,
  damage: 900,
  row: 380,
  land: 260,
};
const OPEN_MS = 85; // за столько пасть проходит большую часть пути
const GAZE_MS = 130;
const JUMP_SHOWN = 4; // на сколько клеток прыгает на «Облике», если место не объявлено
const DUST_GRAVITY = 420;

// частое дрожание; при уменьшенном движении замирает в середине
export const sway = (angle: number) => (reducedMotion() ? 0 : Math.sin(angle));

export interface EaterStage {
  motions: Motions;
  sparks: Spark[];
  open: number;
  side: Direction; // сначала закрывается, потом поворачивается
  gaze: Point;
  food: { t: number; look: string } | null; // что видно в животе в первой фазе
  cues: { left: number; run: () => void }[]; // искры посреди анимации
}

export const createStage = (): EaterStage => ({
  motions: createMotions(),
  sparks: [],
  open: 0,
  side: 'up',
  gaze: [0, 0],
  food: null,
  cues: [],
});

export interface Blocks {
  blocks: PlacedBlock[];
  isDemo?: boolean; // на «Облике» эти блоки никуда не делись: на время анимации прячем
}
export interface Jump {
  from: Point;
  to: Point;
}
export interface Damage {
  points: number;
  at: Point;
}

const inMs = (stage: EaterStage, left: number, run: () => void) => void stage.cues.push({ left, run });
const center = (battle: EaterBattle): Point => {
  const [x, y] = bodyCenter(battle.body);
  return [(x + 0.5) * CELL, (y + 0.5) * CELL];
};
const furOf = (battle: EaterBattle) => FUR_COLORS[battle.phase >= DIGEST_PHASE ? 1 : 0];
const middleOf = ({ x, y }: { x: number; y: number }): Point => [(x + 0.5) * CELL, (y + 0.5) * CELL];

export function reactEater(stage: EaterStage, battle: EaterBattle, event: CommonEvent | EaterEvent) {
  const { motions, sparks } = stage;
  switch (event.kind) {
    case 'ordered':
      stage.food = null;
      startMotion(motions, 'open', LOOK_MS.open);
      break;
    case 'swallowed':
      startMotion<Blocks>(motions, 'swallow', EATER_MS.swallow, { blocks: event.blocks });
      stage.food = event;
      crumbs(stage, battle, event.look);
      break;
    case 'budded':
      startMotion(motions, 'grimace', EATER_MS.grimace);
      break;
    case 'grew':
      startMotion(motions, 'grew', LOOK_MS.grew);
      break;
    case 'budPopped':
      burst(sparks, ...middleOf({ x: event.cell[0], y: event.cell[1] }), ['#ff9aa8', '#d9546f'], {
        count: 12,
      });
      break;
    case 'shed':
      dropGrowths(stage, battle, event.cells);
      break;
    case 'bitten':
      startBite(stage, { blocks: event.blocks });
      break;
    case 'freed':
      shatter(stage, { blocks: event.blocks });
      break;
    case 'spat':
      if (event.blocks.length)
        startMotion(
          motions,
          'spit',
          EATER_MS.spit,
          event.blocks.map(block => [block]),
        );
      break;
    case 'burped':
      startMotion(motions, 'burp', EATER_MS.burp, event.parts);
      inMs(stage, EATER_MS.burp * 0.35, () =>
        burst(sparks, ...mouthTop(battle), ['#c7ef6a', '#8fb83a'], { speed: 120 }),
      );
      break;
    case 'snacked':
      for (const block of event.blocks) burst(sparks, ...middleOf(block), [block.look], { count: 8 });
      break;
    case 'trapped':
      startMotion(motions, 'trap', EATER_MS.trap, event.cells);
      break;
    case 'jumped':
      startJump(stage, battle, { from: event.from, to: event.to });
      break;
    case 'stayed':
      startMotion(motions, 'stay', EATER_MS.stay);
      break;
    case 'damaged':
      takeDamage(stage, battle, event.points, event.source, event.at);
      break;
    case 'cleared':
      startMotion<Blocks>(motions, 'row', LOOK_MS.row, { blocks: event.blocks });
      for (const block of event.blocks)
        burst(sparks, ...middleOf(block), [block.look, '#ffffff'], { count: 3, speed: 150 });
      break;
    case 'locked':
      startMotion(motions, 'land', LOOK_MS.land, event.cells);
      break;
    case 'phase':
      startTransform(stage, battle);
      break;
    case 'rescued':
      for (const block of event.blocks) burst(sparks, ...middleOf(block), [block.look], { count: 2 });
      break;
    case 'won':
      stopMotion(motions, 'choke');
      startWin(stage, battle);
      break;
    case 'lost':
      startMotion<Blocks>(motions, 'lose', LOOK_MS.lose, { blocks: event.blocks });
      break;
    default:
      break;
  }
}

const mouthTop = (battle: EaterBattle): Point => {
  const [x, y] = center(battle);
  return [x, y - CELL * 1.3];
};

// крошки летят, когда он кусает и жуёт
function crumbs(stage: EaterStage, battle: EaterBattle, look: string) {
  for (const share of [0.32, 0.45, 0.58])
    inMs(stage, EATER_MS.swallow * share, () =>
      burst(stage.sparks, ...center(battle), [look, '#fff3d6'], { count: 9, speed: 170, size: 5 }),
    );
}

function shatter({ motions, sparks }: EaterStage, data: Blocks) {
  startMotion(motions, 'freed', LOOK_MS.freed, data);
  for (const block of data.blocks)
    burst(sparks, ...middleOf(block), [block.look, '#fff3d6'], { count: 4, speed: 220 });
}

function startBite({ motions, sparks, cues }: EaterStage, data: Blocks) {
  startMotion(motions, 'bite', EATER_MS.bite, data);
  for (const block of data.blocks)
    cues.push({
      left: EATER_MS.bite * 0.42,
      run: () => burst(sparks, ...middleOf(block), [block.look, '#fff3d6'], { count: 8, speed: 140 }),
    });
}

function dropGrowths(stage: EaterStage, battle: EaterBattle, cells: Point[]) {
  startMotion(stage.motions, 'shed', LOOK_MS.shed, cells);
  for (const [x, y] of cells) burst(stage.sparks, ...middleOf({ x, y }), furOf(battle), { count: 14 });
}

function startJump(stage: EaterStage, battle: EaterBattle, jump: Jump) {
  startMotion(stage.motions, 'jump', EATER_MS.jump, jump);
  const dust = ({ from, to }: Jump, isLanding: boolean) => {
    const [x, y] = isLanding ? to : from;
    for (const side of [0, 1.5, 3])
      burst(stage.sparks, (x + side) * CELL, (y + 3) * CELL - 3, ['#cbb8a6', '#8f7f78', '#efe2d0'], {
        count: isLanding ? 10 : 4,
        speed: isLanding ? 150 : 80,
        life: 520,
        size: 6,
      });
  };
  inMs(stage, EATER_MS.jump * 0.22, () => dust(jump, false));
  inMs(stage, EATER_MS.jump * 0.78, () => dust(jump, true));
  if (!battle.order) stage.food = null;
}

function takeDamage(
  stage: EaterStage,
  battle: EaterBattle,
  points: number,
  source: string,
  at: Point | null,
) {
  addMotion<Damage>(stage.motions, 'damage', LOOK_MS.damage, { points, at: at ?? bodyCenter(battle.body) });
  if (source !== 'rows')
    burst(stage.sparks, ...center(battle), furOf(battle), { count: 26, speed: 260, size: 6 });
  startMotion(stage.motions, 'choke', EATER_MS.choke, source);
}

function startTransform(stage: EaterStage, battle: EaterBattle) {
  startMotion(stage.motions, 'transform', EATER_MS.transform);
  for (const share of [0.35, 0.5, 0.65])
    inMs(stage, EATER_MS.transform * share, () =>
      burst(stage.sparks, ...center(battle), [...FUR_COLORS[0], '#fbf4ea'], {
        count: 26,
        speed: 260,
        size: 6,
        life: 900,
      }),
    );
}

function startWin(stage: EaterStage, battle: EaterBattle) {
  startMotion(stage.motions, 'win', LOOK_MS.win);
  inMs(stage, LOOK_MS.win * WIN_BURST, () =>
    burst(stage.sparks, ...center(battle), [...COLORS, ...furOf(battle)], {
      count: 150,
      speed: 420,
      size: 9,
      life: 1100,
    }),
  );
}
export const WIN_BURST = 0.55; // доля анимации победы, на которой он лопается

// ---------- «Облик» ----------
export const EATER_MOVES: LegendMove[] = [
  { id: 'lick', name: 'Облизывается и нюхает' },
  { id: 'open', name: 'Открывает пасть' },
  { id: 'swallow', name: 'Съел фигуру' },
  { id: 'choke', name: 'Подавился: урон' },
  { id: 'grimace', name: 'Чужая фигура: почка' },
  { id: 'grew', name: 'Почка стала наростом' },
  { id: 'shed', name: 'Наросты отвалились' },
  { id: 'bite', name: 'Злится и грызёт блоки' },
  { id: 'spit', name: 'Плюёт мусором' },
  { id: 'jump', name: 'Прыжок' },
  { id: 'stay', name: 'Прыгать некуда' },
  { id: 'trap', name: 'Пойман' },
  { id: 'freed', name: 'Вырвался: блоки вдребезги' },
  { id: 'transform', name: 'Начало несварения', phases: [DIGEST_PHASE] },
  { id: 'rumble', name: 'Живот урчит', phases: [DIGEST_PHASE] },
  { id: 'burp', name: 'Отрыжка фигурой', phases: [DIGEST_PHASE] },
  { id: 'win', name: 'Победа: лопнул' },
  { id: 'lose', name: 'Поражение: съел всё' },
];

export function playEater(stage: EaterStage, battle: EaterBattle, id: string) {
  const { motions } = stage,
    { field, body, flyer } = battle,
    all = field.blocks.flatMap((row, y) => row.flatMap((block, x) => (block ? [{ x, y, ...block }] : [])));
  stage.cues = [];
  // прошлую анимацию обрываем: иначе позы сложатся
  motions.list = [];
  const look = flyer?.look ?? COLORS[PIECE.O];
  if (id === 'swallow') {
    const blocks = flyer ? flyerCells(flyer).map(([x, y]) => ({ x, y, look, piece: NO_PIECE })) : [];
    startMotion<Blocks>(motions, id, EATER_MS.swallow, { blocks });
    crumbs(stage, battle, look);
  } else if (id === 'bite') {
    const near = nearestBlocks(field, bodyCenter(body), EATER.bite).map(String);
    startBite(stage, { blocks: all.filter(({ x, y }) => near.includes(`${x},${y}`)), isDemo: true });
  } else if (id === 'spit') {
    startMotion(motions, id, EATER_MS.spit, landDrops(field, battle.spits, EATER.topRows));
  } else if (id === 'burp') {
    const drops =
      battle.meals[0]?.drops ??
      EATER_LEFTOVERS[PIECE.O].map((shape, i) => ({ shape, look, x: battle.spits[i]?.x ?? i }));
    reactEater(stage, battle, { kind: 'burped', t: PIECE.O, parts: landDrops(field, drops, EATER.topRows) });
  } else if (id === 'jump') {
    const from: Point = battle.nextSpot ?? [
      body.x >= JUMP_SHOWN ? body.x - JUMP_SHOWN : body.x + JUMP_SHOWN,
      body.y - 2,
    ];
    // прилетает на своё место: в конце ничего не дёргается
    startJump(stage, battle, { from, to: [body.x, body.y] });
  } else if (id === 'trap') {
    startMotion(
      motions,
      id,
      EATER_MS.trap,
      trapMarks(field, body).map(mark => mark.cell),
    );
  } else if (id === 'freed') {
    const near = breakOutCells(field, body, EATER.breakOut).map(String);
    shatter(stage, { blocks: all.filter(({ x, y }) => near.includes(`${x},${y}`)), isDemo: true });
  } else if (id === 'choke') takeDamage(stage, battle, EATER.damage.feed, 'feed', null);
  else if (id === 'shed') {
    const grown = body.growths.length
      ? body.growths
      : ([
          [-1, 0],
          [3, 2],
        ] as Point[]);
    dropGrowths(
      stage,
      battle,
      grown.map(([x, y]) => [body.x + x, body.y + y]),
    );
  } else if (id === 'transform') startTransform(stage, battle);
  else if (id === 'win') startWin(stage, battle);
  else if (id === 'lose') startMotion<Blocks>(motions, id, LOOK_MS.lose, { blocks: all, isDemo: true });
  else {
    const waited: Record<string, number> = { grimace: EATER_MS.grimace, stay: EATER_MS.stay, ...LOOK_MS };
    if (id === 'open') stage.open = 0;
    startMotion(motions, id, waited[id]);
  }
}

// ---------- каждый кадр ----------
const approach = (from: number, to: number, dt: number, ms: number) => to + (from - to) * Math.exp(-dt / ms);

export function tickEater(stage: EaterStage, battle: EaterBattle, dt: number) {
  const { order, flyer, body } = battle,
    verdict = foresee(battle);
  // верную фигуру ждёт с распахнутой пастью, от чужой прикрывается
  const wanted = !order || stage.side !== battle.side ? 0 : verdict === 'right' ? 1 : verdict ? 0.42 : 0.78;
  stage.open = approach(stage.open, wanted, dt, OPEN_MS);
  if (stage.open < 0.05) stage.side = battle.side;
  if (flyer) {
    const cells = flyerCells(flyer),
      [x, y] = bodyCenter(body),
      dx = cells.reduce((sum, cell) => sum + cell[0], 0) / cells.length - x,
      dy = cells.reduce((sum, cell) => sum + cell[1], 0) / cells.length - y,
      far = Math.hypot(dx, dy) || 1;
    stage.gaze = [
      approach(stage.gaze[0], dx / far, dt, GAZE_MS),
      approach(stage.gaze[1], dy / far, dt, GAZE_MS),
    ];
  }
  for (const cue of stage.cues) cue.left -= dt;
  const due = stage.cues.filter(cue => cue.left <= 0);
  stage.cues = stage.cues.filter(cue => cue.left > 0);
  for (const cue of due) cue.run();
  tickSparks(stage.sparks, dt, DUST_GRAVITY);
  drool(stage, battle, dt);
}

// слюна капает, когда нужная фигура совсем рядом
const DROOL_PER_MS = 0.006;
function drool(stage: EaterStage, battle: EaterBattle, dt: number) {
  if (foresee(battle) !== 'right' || progressOf(stage.motions, 'swallow') !== null) return;
  const drops =
    Math.floor((stage.motions.time + dt) * DROOL_PER_MS) - Math.floor(stage.motions.time * DROOL_PER_MS);
  if (drops <= 0) return;
  const [x, y] = center(battle);
  burst(stage.sparks, x + stage.gaze[0] * CELL, y + stage.gaze[1] * CELL, ['#bfeaff', '#e8fbff'], {
    count: 2,
    speed: 60,
    size: 4,
    life: 500,
  });
}
