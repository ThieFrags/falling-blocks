/** Сингулярность: её собственные ходы. Глаз, вдох, глоток, поворот постройки и рост */
import type { Point } from '../../../types';
import { coin, randomInt } from '../../../common/random';
import { SINGULARITY } from '../../../config/modes/legend-singularity';
import { after, emit, hit } from '../../../arena/battle';
import { DIRECTIONS, type Direction, turnDirection } from '../../../arena/direction';
import { blockAt, takeBlocks } from '../../../arena/field';
import { faceCells } from '../../../arena/mechanics/core-body';
import { growCore } from '../../../arena/mechanics/grow-core';
import { heal } from '../../../arena/mechanics/heal';
import { pullIn } from '../../../arena/mechanics/pull-in';
import { emptyFaces, readyFaces } from '../../../arena/mechanics/ready-faces';
import { spinField, spinPoint } from '../../../arena/mechanics/spin-field';
import { countThreat, nextInPlan } from '../../../arena/mechanics/threat-clock';
import { pickSpot } from '../../../arena/mechanics/weak-spot';
import { busyCells, cellsOf, faceMiddle, giveMarks, settle } from './singularity-damage';
import type { Quarter, SingularityBattle, Threat, ThreatKind } from './singularity-state';

const { ms, extras, stages, warnMoves, damage, phases } = SINGULARITY;
export const LAST_PHASE = phases.length - 1;

export const stageOf = (battle: SingularityBattle) => stages[battle.phase];
// лечение не возвращает босса в прошлую стадию
export const healSingularity = (battle: SingularityBattle, points: number) =>
  heal(battle, points, battle.maxHp * phases[battle.phase]);

// Фигура пролетела мимо: ядро втягивает её обратно и лечится, а за ней дёргает и остальные блоки.
// Для игрока это платный способ расправить постройку, если дыру засыпало
export function swallowFlyBy(battle: SingularityBattle, cells: Point[], done?: () => void) {
  const blocks = takeBlocks(battle.field, cells),
    healed = healSingularity(battle, SINGULARITY.heal.flyBy);
  battle.fed = SINGULARITY.fedMoves + 1; // этот ход тоже отсчитается
  emit(battle, { kind: 'missSwallowed', blocks, healed });
  after(battle, ms.miss, () => {
    const moves = pullIn(battle.field, battle.core, SINGULARITY.flyByPullCells);
    if (!moves.length) {
      done?.();
      return;
    }
    emit(battle, { kind: 'pulled', reason: 'vacuum', moves });
    after(battle, ms.pull, () => settle(battle, cellsOf(moves), done));
  });
}

// ---------- глаз ----------
export function openEye(battle: SingularityBattle) {
  const dirs = battle.queue.next.filter(piece => !piece.isDirHidden).map(piece => piece.dir);
  const spot = pickSpot(battle.field, battle.core, dirs.slice(0, SINGULARITY.eye.openMoves));
  if (!spot) return;
  battle.eye = { ...spot, left: SINGULARITY.eye.openMoves };
  emit(battle, { kind: 'eyeOpened', ...spot });
}

export function closeEye(battle: SingularityBattle) {
  if (!battle.eye) return;
  const { cell, dir } = battle.eye;
  Object.assign(battle, { eye: null, eyeRest: SINGULARITY.eye.restMoves });
  emit(battle, { kind: 'eyeClosed', cell, dir });
}

// перед каждой фигурой: глаз отдыхает или открывается
export function blink(battle: SingularityBattle) {
  if (battle.eye) return;
  if (battle.eyeRest > 0) battle.eyeRest--;
  else openEye(battle);
}

// ---------- угрозы ----------
export function dropThreat(battle: SingularityBattle) {
  if (battle.threat) emit(battle, { kind: 'threatDropped', threat: battle.threat });
  battle.threat = null;
}

export function warn(battle: SingularityBattle, threat: Threat) {
  dropThreat(battle);
  battle.threat = threat;
  emit(battle, { kind: 'threatened', threat: { ...threat } });
}

const isLastChanceDue = (battle: SingularityBattle) =>
  battle.phase === LAST_PHASE - 1 &&
  battle.hp <= battle.maxHp * phases[LAST_PHASE] &&
  battle.threat?.kind !== 'grow';

// перед каждой фигурой: объявить рост или следующую угрозу по плану стадии
export function planThreat(battle: SingularityBattle) {
  if (isLastChanceDue(battle)) {
    warn(battle, { kind: 'grow', left: warnMoves.grow });
    return;
  }
  const plan = stageOf(battle).plan.filter(kind => kind === 'spin' || extras[kind]);
  const kind = nextInPlan(battle, plan);
  if (kind) warn(battle, makeThreat(battle, kind));
}

export function makeThreat(battle: SingularityBattle, kind: ThreatKind, left = warnMoves.threat): Threat {
  if (kind === 'gulp') return { kind, left, dir: tastiestFace(battle) };
  if (kind === 'spin') return { kind, left, quarter: coin() ? 1 : -1 };
  return { kind, left };
}

// самая заполненная из недостроенных граней: её обиднее всего потерять и проще всего достроить
function tastiestFace({ field, core }: SingularityBattle): Direction {
  const filled = (dir: Direction) => faceCells(core, dir).filter(([x, y]) => blockAt(field, x, y)).length;
  const unfinished = DIRECTIONS.filter(dir => filled(dir) < core.size);
  const dirs = unfinished.length ? unfinished : [...DIRECTIONS],
    most = Math.max(...dirs.map(filled)),
    best = dirs.filter(dir => filled(dir) === most);
  return best[randomInt(0, best.length - 1)];
}

// Фигура улеглась, урон посчитан: ход босса
export function takeTurn(battle: SingularityBattle) {
  if (battle.eye && --battle.eye.left <= 0) closeEye(battle);
  battle.fed = Math.max(0, battle.fed - 1);
  const { threat } = battle,
    outcome = countThreat(battle);
  if (!threat) return;
  if (outcome === 'warned') emit(battle, { kind: 'threatTicked', threat: { ...threat } });
  else if (threat.kind !== 'grow') strike(battle, threat); // рост начинает новую стадию: duePhase
}

export function strike(battle: SingularityBattle, threat: Threat) {
  Object.assign(battle, { threat: null, rest: Math.max(battle.rest, stageOf(battle).calmMoves) });
  if (threat.kind === 'inhale') inhale(battle);
  else if (threat.kind === 'gulp') gulp(battle, threat.dir!);
  else if (threat.kind === 'spin') spin(battle, threat.quarter!);
}

function inhale(battle: SingularityBattle) {
  emit(battle, { kind: 'inhaleCharging' });
  after(battle, ms.inhaleCharge, () => {
    const moves = pullIn(battle.field, battle.core, SINGULARITY.inhaleCells, busyCells(battle));
    emit(battle, { kind: 'pulled', reason: 'inhale', moves });
    after(battle, ms.inhale, () => settle(battle, cellsOf(moves)));
  });
}

function gulp(battle: SingularityBattle, dir: Direction) {
  const { field, core } = battle;
  emit(battle, { kind: 'gulpCharging', dir });
  after(battle, ms.gulpCharge, () => {
    const isFull = readyFaces(field, core).includes(dir);
    const { faces, moves } = emptyFaces(field, core, [dir], { busy: busyCells(battle) }),
      [{ blocks }] = faces;
    if (isFull) {
      emit(battle, { kind: 'choked', dir, blocks, moves });
      hit(battle, damage.choke, 'choke', faceMiddle(core, dir));
      if (battle.status !== 'play') return;
      giveMarks(battle, 1);
    } else {
      const healed = healSingularity(battle, blocks.length * SINGULARITY.heal.gulpBlock);
      emit(battle, { kind: 'gulped', dir, eaten: blocks, moves, healed });
    }
    after(battle, isFull ? ms.choke : ms.gulp, () => settle(battle, cellsOf(moves)));
  });
}

function spin(battle: SingularityBattle, quarter: Quarter) {
  emit(battle, { kind: 'spinCharging', quarter });
  after(battle, ms.spinCharge, () => {
    const { field } = battle,
      moves = spinField(field, quarter);
    let eye = null;
    if (battle.eye) {
      eye = { from: battle.eye.cell, to: spinPoint(field.width, battle.eye.cell, quarter) };
      Object.assign(battle.eye, { cell: eye.to, dir: turnDirection(battle.eye.dir, quarter) });
    }
    emit(battle, { kind: 'spun', quarter, moves, eye });
    after(battle, ms.spin, () => settle(battle, []));
  });
}

// поле меняется сразу: стенд после перехода к фазе отложенных шагов не ждёт
export function grow(battle: SingularityBattle) {
  closeEye(battle);
  battle.threat = null;
  const from = battle.core,
    { core, absorbed } = growCore(battle.field, from, SINGULARITY.grownBy);
  battle.core = core;
  emit(battle, { kind: 'grew', from, to: core, absorbed });
  after(battle, ms.grow, () =>
    settle(
      battle,
      DIRECTIONS.flatMap(dir => faceCells(core, dir)),
    ),
  );
}
