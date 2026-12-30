/** Сингулярность: поза тела в этом кадре. Стадия задаёт основу, анимации её меняют */
import { DIRECTIONS, type Direction } from '../../../../domain/arena/direction';
import type { Point } from '../../../../domain/types';
import type { SingularityBattle } from '../../../../domain/mechanics/legends/singularity/singularity-state';
import { easeIn, easeInOut, easeOut, mix, portion, progressOf, pulse } from '../motion';
import { type BodyPose, knock } from './body';
import { CELL_PIXELS, STAGES } from './looks';
import { CHOKE_COUGH, GROW_PUSH, type Scene, buildTurn } from './scene';

export interface Shot {
  body: BodyPose;
  scale: number;
  turn: number; // поворот тела целиком
  offset: Point; // сдвиг тела в точках холста
  pull: number; // добавка к прогибу сетки, в клетках
  glow: number; // во сколько раз ярче свет
  dusk: number; // насколько стемнело, 0…1
  isGone: boolean; // тела больше нет
}

const INSET = 8;
const SPLIT = 0.5; // когда куб в переходе раскалывается на осколки
const BLINK_MS = 170;
export const WON_FALL = 0.66; // весь мир уже внутри
export const LOST_FALL = 0.72;

function basePose(stage: number, scene: Scene, battle: SingularityBattle): BodyPose {
  const wave = Math.sin(scene.breath);
  return {
    stage,
    size: battle.core.size * CELL_PIXELS,
    shift: [Math.round(scene.gaze[0] * 3), Math.round(scene.gaze[1] * 3)],
    inset: INSET + (wave > 0.35 ? 1 : 0),
    crack: stage > 0 ? 1 : 0,
    gape: stage === 2 ? 0.86 + wave * 0.1 : 0,
    dents: {},
    scatter: stage === 3 ? 1.5 + wave * 1.2 : null,
    shardTurn: stage === 3 ? Math.sin(scene.motions.time / 1900) * 0.06 : 0,
    fallen: 0,
    sway: scene.motions.time,
    hole: stage === 3 ? 1 + wave * 0.04 : 0,
    disc: stage === 3 ? 1 : 0,
    discSpin: scene.angle * 1.6,
    horizon: stage === 4 ? 0.88 + wave * 0.12 : 0,
    flow: scene.angle * 9,
    eye: { open: 1, gaze: scene.gaze, pupil: 1, tilt: 0 },
    eyeStage: stage,
    maw: null,
    peek: null,
  };
}

// Переход: прежний облик ломается, из него выходит новый
function shiftPose(body: BodyPose, from: number, to: number, k: number) {
  body.eyeStage = mix(from, to, easeInOut(portion(k, 0.4, 0.75)));
  body.eye.open =
    k < 0.4
      ? 1 - 0.75 * easeOut(portion(k, 0, 0.2))
      : 0.25 + 0.75 * easeOut(portion(k, 0.4, 0.7)) + 0.3 * pulse(portion(k, 0.45, 1));
  if (to === 1) body.crack = easeInOut(portion(k, 0.2, 0.75));
  if (to === 2) body.gape = 0.86 * easeOut(portion(k, 0.35, 0.65)) * (1 + 0.16 * pulse(portion(k, 0.55, 1)));
  if (to === 3 && k < SPLIT) {
    Object.assign(body, { stage: 2, scatter: null, hole: 0, disc: 0 });
    body.gape = 0.86 - 0.5 * easeOut(portion(k, 0, 0.35)) + 0.9 * easeIn(portion(k, 0.35, SPLIT));
  } else if (to === 3) {
    const out = portion(k, SPLIT, 1);
    body.scatter = 1.5 + 14 * pulse(easeOut(out));
    body.shardTurn = 0.9 * (1 - easeOut(out));
    body.disc = easeOut(out);
  }
  if (to === 4 && k < 0.6) {
    const fall = portion(k, 0, 0.55);
    Object.assign(body, { stage: 3, horizon: 0, scatter: 1.5, fallen: fall });
    body.shardTurn = easeIn(fall) * 2;
    body.hole = 1 + 0.35 * easeIn(fall);
    body.disc = 1 - easeIn(fall);
  } else if (to === 4) body.horizon = easeOut(portion(k, 0.6, 0.9));
}

// calm: без тряски и вращения, меняется только сам облик
export function shotOf(scene: Scene, battle: SingularityBattle, calm: boolean): Shot {
  const shot = movedShot(scene, battle);
  if (!calm) return shot;
  Object.assign(shot, { turn: 0, offset: [0, 0] });
  shot.body.shardTurn = 0;
  return shot;
}

function movedShot(scene: Scene, battle: SingularityBattle): Shot {
  const { motions } = scene,
    { phase, threat, eye, core } = battle,
    look = STAGES[phase],
    k = (id: string) => progressOf(motions, id),
    dataOf = <D>(id: string) => motions.list.find(m => m.id === id)!.data as D;
  const body = basePose(phase, scene, battle);
  const shot: Shot = { body, scale: 1, turn: 0, offset: [0, 0], pull: 0, glow: 1, dusk: 0, isGone: false };
  // место глазка на грани, в пикселях от её начала
  const alongFace = (cell: Point, dir: Direction) =>
    ((dir === 'down' || dir === 'up' ? cell[0] - core.x : cell[1] - core.y) + 0.5) * CELL_PIXELS;

  // моргание: по часам сцены, без случайности
  if (look.blinkMs) {
    const at = motions.time % look.blinkMs;
    if (at < BLINK_MS) body.eye.open = 1 - pulse(at / BLINK_MS);
  }
  if (eye) {
    const lids = 0.75 + 0.25 * Math.sin(motions.time / 260);
    body.peek = {
      dir: eye.dir,
      at: alongFace(eye.cell, eye.dir),
      open: lids * easeOut(k('peekOpen') ?? 1),
    };
  }

  if (battle.fed) body.eye.open *= 0.6; // сыт и сонный
  if (threat) {
    const near = scene.tension;
    if (threat.kind === 'inhale') {
      body.eye.pupil = 1 + near * 0.9 + 0.2 * Math.sin(scene.breath * 2);
      shot.pull += near * 1.1 * (0.75 + 0.25 * Math.sin(scene.breath * 2));
    }
    if (threat.kind === 'gulp' && threat.dir)
      body.maw = { dir: threat.dir, open: near * (0.42 + 0.14 * Math.sin(scene.breath * 2.2)) };
    if (threat.kind === 'spin' && threat.quarter)
      body.eye.tilt = threat.quarter * near * (0.8 + 0.12 * Math.sin(motions.time / 170));
    if (threat.kind === 'grow') {
      body.eye.open = 1 + near * 0.15;
      shot.glow += near * 0.5 * (0.5 + 0.5 * Math.sin(motions.time / 200));
    }
    const warn = k('warn');
    if (warn !== null) body.eye.open *= 1 - 0.75 * pulse(easeOut(warn));
  }

  // ---------- удары игрока ----------
  const face = k('faceEcho');
  if (face !== null)
    for (const dir of dataOf<{ dirs: Direction[] }>('faceEcho').dirs) {
      const dent = pulse(portion(face, 0.02, 0.7)),
        [x, y] = knock(dir, 5 * dent);
      body.dents[dir] = Math.round(6 * dent);
      shot.offset = [shot.offset[0] + x, shot.offset[1] + y];
      body.eye.open = Math.min(body.eye.open, 1 - 0.6 * dent);
    }
  const hurt = k('eyeHit');
  if (hurt !== null) {
    const { dir, cell } = dataOf<{ dir: Direction; cell: Point }>('eyeHit'),
      back = easeOut(portion(hurt, 0, 0.12)) * (1 - easeInOut(portion(hurt, 0.2, 0.8)));
    shot.offset = knock(dir, 13 * back);
    body.eye.open = hurt < 0.05 ? 1.25 : easeInOut(portion(hurt, 0.55, 0.95));
    if (hurt < 0.4) body.peek = { dir, at: alongFace(cell, dir), open: hurt < 0.05 ? 1 : 0 };
    if (hurt > 0.3 && hurt < 0.6) shot.offset[0] += Math.sin(hurt * 190) * 2;
  }
  const closing = k('shellClosed');
  if (closing !== null) {
    body.eye.open = 1.2 - 0.9 * easeIn(portion(closing, 0.6, 1));
    body.eye.pupil = 0.4;
    shot.scale = 1 - 0.07 * easeIn(closing);
    shot.pull += 0.8 * easeIn(closing);
    shot.glow += closing;
  }
  const blast = k('shellBurst');
  if (blast !== null) {
    const shake = 5 * (1 - blast) ** 2;
    body.eye.open = easeInOut(portion(blast, 0.6, 0.95));
    shot.scale = 1 - 0.16 * pulse(easeOut(portion(blast, 0, 0.5)));
    shot.pull -= 2.6 * pulse(portion(blast, 0, 0.6));
    shot.glow += 1.4 * (1 - blast);
    shot.offset = [Math.sin(blast * 90) * shake, Math.cos(blast * 70) * shake];
    for (const dir of DIRECTIONS) body.dents[dir] = Math.round(5 * (1 - easeOut(blast)));
  }

  // ---------- удары босса ----------
  const pulled = k('pull') ?? k('miss');
  if (pulled !== null) {
    body.eye.pupil = 1 + 1.3 * pulse(pulled);
    shot.pull += pulse(pulled);
  }
  const charge = k('inhaleCharge');
  if (charge !== null) {
    body.eye.open = 1 + 0.2 * charge;
    body.eye.pupil = 1.8 + charge;
    body.inset = INSET + Math.round(3 * charge);
    shot.scale = 1 - 0.06 * easeOut(charge) + Math.sin(charge * 60) * 0.008 * charge;
    shot.pull += 1 + 1.2 * easeOut(charge);
  }
  const inhale = k('inhale');
  if (inhale !== null) {
    body.eye.pupil = 2.8 - 1.8 * easeIn(inhale);
    shot.scale = 0.94 + 0.13 * easeOut(portion(inhale, 0.5, 0.8)) - 0.07 * portion(inhale, 0.8, 1);
    shot.pull += 2.2 * (1 - easeInOut(inhale));
    shot.glow += 0.8 * pulse(inhale);
  }
  const opening = k('gulpCharge');
  if (opening !== null) {
    const { dir } = dataOf<{ dir: Direction }>('gulpCharge');
    body.maw = { dir, open: 0.5 + 0.5 * easeOut(opening) };
    body.eye.open = 0.45;
    shot.offset = knock(dir, 5 * easeOut(opening));
  }
  const gulp = k('gulp');
  if (gulp !== null) {
    const { dir } = dataOf<{ dir: Direction }>('gulp');
    body.maw = { dir, open: 1 - easeIn(portion(gulp, 0.6, 0.75)) };
    body.eye.open = 0.45;
    shot.offset = knock(dir, -7 * pulse(portion(gulp, 0, 0.75)));
    shot.pull += 0.8 * pulse(gulp);
  }
  const digest = k('digest');
  if (digest !== null && digest > 0) {
    // проглотил: комок прошёл, глаз довольно сощурен
    shot.scale = 1 + 0.07 * pulse(portion(digest, 0, 0.5)) - 0.03 * pulse(portion(digest, 0.5, 1));
    body.eye.open = Math.min(body.eye.open, 0.45 + 0.55 * portion(digest, 0.6, 1));
  }
  const choke = k('choke');
  if (choke !== null) {
    const { dir } = dataOf<{ dir: Direction }>('choke'),
      isStuck = choke < CHOKE_COUGH,
      stuck = portion(choke, 0, CHOKE_COUGH),
      after = portion(choke, CHOKE_COUGH, 1);
    body.maw = { dir, open: isStuck ? 0.8 + 0.2 * Math.sin(stuck * 30) : 1 - easeOut(after) };
    body.eye.open = isStuck ? 1.3 : easeInOut(portion(after, 0.5, 1));
    body.eye.pupil = 0.35;
    shot.scale = isStuck
      ? 1 + 0.13 * easeOut(stuck) + 0.012 * Math.sin(stuck * 50)
      : 1 - 0.1 * pulse(easeOut(after));
    shot.offset = knock(dir, isStuck ? Math.sin(stuck * 44) * 2.5 : 12 * (1 - easeOut(after)));
  }
  const turn = buildTurn(scene);
  if (turn) {
    body.peek = null; // пока всё едет, он показывал бы не туда
    if (phase === 3) body.shardTurn += turn;
    else shot.turn = turn;
    if (k('spinCharge') !== null) body.eye.open = 0.4;
    body.eye.tilt = -0.8 * Math.sign(turn);
    body.discSpin -= turn * 2;
  }
  const grow = k('grow');
  if (grow !== null) {
    const { from, to } = dataOf<{ from: { size: number }; to: { size: number } }>('grow'),
      small = from.size / to.size,
      done = GROW_PUSH + 0.06,
      // сначала жадно пухнет вместе с тем, что съел, потом рывком становится больше
      swell = small * (1 + 0.05 * portion(grow, 0.2, 0.6));
    shot.scale =
      grow < done
        ? mix(swell, 1.07, easeIn(portion(grow, GROW_PUSH - 0.08, done)))
        : 1.07 - 0.07 * easeOut(portion(grow, done, 1));
    body.eye.pupil = 1 + 3 * pulse(portion(grow, 0, 0.8));
    shot.pull += 1.9 * pulse(portion(grow, 0, 0.8));
    shot.glow += 1.2 * pulse(grow);
  }

  const shift = k('shift');
  if (shift !== null) {
    const { from, to } = dataOf<{ from: number; to: number }>('shift'),
      tremble = shift < 0.45 ? portion(shift, 0, 0.42) : 0;
    shiftPose(body, from, to, shift);
    shot.pull += 1.6 * pulse(portion(shift, 0, 0.5)) - 1.8 * pulse(portion(shift, 0.45, 0.8));
    shot.glow += 1.5 * pulse(portion(shift, 0.3, 0.9));
    shot.offset = [Math.sin(shift * 160) * 3 * tremble, Math.cos(shift * 130) * 2 * tremble];
  }
  const hungry = k('hungry');
  if (hungry !== null) {
    body.eye.open = 0.6 + 0.4 * easeOut(hungry) + 0.3 * pulse(hungry);
    body.eye.pupil = 1 + 0.8 * pulse(hungry);
    shot.pull += pulse(hungry);
  }
  const refused = k('refused');
  if (refused !== null) {
    body.eye.open = 0.4;
    shot.offset = [Math.sin(refused * Math.PI * 4) * 4 * (1 - refused), 0];
  }
  endings(scene, battle, shot);
  return shot;
}

// гибель и поражение
function endings({ motions }: Scene, battle: SingularityBattle, shot: Shot) {
  const { body } = shot,
    won = progressOf(motions, 'won'),
    lost = progressOf(motions, 'lost'),
    rescued = progressOf(motions, 'rescued');
  if (won !== null && won > 0) {
    const panic = portion(won, 0, 0.12),
      fall = portion(won, 0.12, WON_FALL),
      shake = 4 * panic * (1 - fall),
      isFalling = won < WON_FALL;
    body.eye = {
      open: 1.2,
      gaze: [Math.sin(won * 160) * 0.8, Math.cos(won * 110) * 0.8],
      pupil: 0.4,
      tilt: 0,
    };
    shot.scale = Math.max(0, 1 + 0.12 * panic - 1.12 * easeIn(fall));
    shot.turn = easeIn(fall) * 5;
    shot.offset = [Math.sin(won * 300) * shake, Math.cos(won * 260) * shake];
    shot.pull += (isFalling ? 4.5 * easeInOut(fall) : 0) - 2 * pulse(portion(won, 0.74, 0.95));
    shot.glow = isFalling ? 1.4 + fall : 0;
    shot.isGone = !isFalling;
    shot.dusk = 0.75 * portion(won, 0.4, WON_FALL) * (1 - portion(won, 0.74, 0.8));
  } else if (battle.status === 'won' && won === null) shot.isGone = true;
  if (lost !== null || battle.status === 'lost') {
    const k = lost ?? 1,
      fall = portion(k, 0.1, LOST_FALL);
    body.eye.pupil = 1 + 2.4 * pulse(fall);
    body.eye.open = k < 0.1 ? 1 - 0.7 * pulse(k / 0.1) : 1.15 * (1 - easeInOut(portion(k, 0.88, 1)));
    body.eye.gaze = [0, 0];
    body.shift = [0, 0];
    shot.scale = 1 + 0.08 * easeInOut(fall);
    shot.pull += 3 * easeInOut(fall) * (1 - 0.5 * portion(k, LOST_FALL, 1));
    shot.dusk = 0.62 * portion(k, 0.3, 0.9);
    shot.glow = 1 + fall;
  }
  if (rescued !== null) {
    body.eye.pupil = 1 + 2 * pulse(rescued);
    shot.pull += 2 * pulse(rescued);
  }
}
