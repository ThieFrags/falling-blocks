/** вторая фаза боссов: у каждого своё правило поля */
import type { BossKey, Point, ToolKey } from '../../types';
import { shuffle } from '../../common/random';
import { keys } from '../../common/utils';
import { PETRIFY, SHORT_CIRCUIT, TENTACLE } from '../../config/modes/boss-phases';
import { BOSSES } from '../../content/bosses';
import { emit } from '../../events/events';
import { stage } from '../../ports/ports';
import { save } from '../../ports/saves';
import { boss, game, progress } from '../../state/state';
import { inPhase, isWounded } from '../../rules/boss';
import { canWrap, petrified, topOf } from '../../engine/board';

// новый бой
export const freshPhase = () => ({
  isSecondPhase: false,
  grab: null,
  grabRest: 0,
  lastGrab: -1,
  shorted: {},
});

const STARTS: Partial<Record<BossKey, () => void>> = {
  octopus: () => (boss.grabRest = TENTACLE.firstPauseMs),
  golem: markStone,
};
const TICKS: Partial<Record<BossKey, (dt: number) => void>> = { octopus: tickTentacle, robot: tickShorts };

export function tickPhase(dt: number) {
  if (boss.dying) return;
  if (!boss.isSecondPhase) {
    if (BOSSES[boss.key!].phase && isWounded()) startPhase();
    return;
  }
  TICKS[boss.key!]?.(dt);
}

// Здоровье больше не вернёт первую фазу. Объяснение один раз за всё время, потом оно в бестиарии
function startPhase() {
  const key = boss.key!,
    isNew = !progress.phases.includes(key);
  boss.isSecondPhase = true;
  boss.items = [];
  if (isNew) {
    progress.phases.push(key);
    save('boss-phases', JSON.stringify(progress.phases));
  }
  STARTS[key]?.();
  stage.play({ kind: 'bossPhase', boss: key, isNew });
}

// ---------- Спрут: щупальце ----------

// целится туда, где ниже всего: чаще всего это колодец под палку. Два раза подряд один столбец не берёт
function aimTentacle() {
  const columns = shuffle(TENTACLE.columns.filter(x => x !== boss.lastGrab)),
    lowest = Math.max(...columns.map(topOf));
  return columns.find(x => topOf(x) === lowest)!;
}

const pieceIn = (col: number) => game.piece.m.some(r => r.some((v, i) => v && game.piece.x + i === col));

function tickTentacle(dt: number) {
  const { grab } = boss;
  if (!grab) {
    if ((boss.grabRest -= dt) > 0) return;
    const col = aimTentacle();
    boss.lastGrab = col;
    boss.grab = { col, stage: 'warn', left: TENTACLE.warningMs, damage: 0 };
    emit('sound', 'prank');
    emit('bossMood', 'windup');
    return;
  }
  grab.left = Math.max(0, grab.left - dt);
  if (grab.left) return;
  if (grab.stage === 'warn') {
    if (pieceIn(grab.col)) return; // фигуру не давит: ждёт, пока она уйдёт
    Object.assign(grab, { stage: 'hold', left: TENTACLE.holdMs });
    emit('bonus', 'Щупальце схватило столбец!');
    emit('bossMood', 'throw');
    emit('sound', 'thud');
  } else if (grab.stage === 'hold') releaseTentacle();
  else {
    boss.grab = null;
    boss.grabRest = TENTACLE.restMs;
  }
}

function releaseTentacle() {
  Object.assign(boss.grab!, { stage: 'leave', left: TENTACLE.leaveMs });
  emit('sound', 'hiss');
}

// урон, пока щупальце держит столбец
export function hurtTentacle(points: number) {
  const { grab } = boss;
  if (grab?.stage !== 'hold') return;
  grab.damage += points;
  if (grab.damage < TENTACLE.releaseDamage) return;
  releaseTentacle();
  emit('bonus', 'Щупальце отпустило!');
}

// ---------- Гранит: окаменение ----------

// Следующая каменная всегда видна в «Дальше». Спрятанная в Hold не в счёт: иначе камней больше не было бы
export function markStone() {
  if (!inPhase('golem') || game.piece.isStone || game.queue.some(p => p.isStone)) return;
  const piece = game.queue[PETRIFY.every - 2]; // текущая уже на поле, эта выйдет через every − 1 фигур
  if (piece) piece.isStone = true;
}

// босса больше нет: непоставленные камни снова обычные
export function clearStones() {
  for (const p of [game.piece, game.held, ...game.queue]) if (p) p.isStone = false;
}

// фигура легла: её клетки каменеют
export function petrifyPiece(placed: Point[]) {
  if (!game.piece.isStone) return;
  const cells = placed.filter(([x, y]) => canWrap(game.grid[y][x]));
  for (const [x, y] of cells) game.grid[y][x] = petrified(game.grid[y][x]!);
  if (!cells.length) return;
  emit('petrified', cells);
  emit('bossMood', 'throw');
  emit('sound', 'thud');
}

// ---------- Вольт: короткое замыкание ----------

export function shortCircuit(what: ToolKey | 'hold') {
  if (!inPhase('robot')) return;
  boss.shorted[what] = SHORT_CIRCUIT.offMs;
  emit('shorted', what);
  emit('bossMood', 'throw');
}

function tickShorts(dt: number) {
  for (const what of keys(boss.shorted)) if ((boss.shorted[what]! -= dt) <= 0) delete boss.shorted[what];
}
