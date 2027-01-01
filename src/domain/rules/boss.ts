/** что сейчас с боссом */
import type { BossItem, BossKey, Piece, Point, ThrowKind, ToolKey } from '../types';
import { clamp } from '../common/utils';
import { BOARD_COLUMNS } from '../config/shared/board-size';
import { PIECE } from '../config/shared/piece-shapes';
import { BOSS_JUNK, BOSS_RAGE } from '../config/modes/boss-fight';
import { SURPRISE_BOX } from '../config/modes/boss-phases';
import { RUN_LEGEND_HP_SHARE } from '../config/modes/rogue-floors';
import { BOSSES, BOSS_ORDER } from '../content/bosses';
import { boss, run } from '../state/state';
import { difficulty } from './difficulty';

export const isBossFight = () => boss.key !== null;

export const isHardBoss = () => boss.mode in BOSSES;

// выбран отдельно, а не в БОСС РАШ или забеге
export const bossLevel = () => difficulty().boss;

// множитель здоровья боссов забега от сложности
export const runBossHealth = () => difficulty().run.bossHp ?? bossLevel().hp;

export const runLegendHpShare = () => RUN_LEGEND_HP_SHARE[run.climb ? 'climb' : 'rogue'] * runBossHealth();

// злится сам: мало здоровья или такая ступень «Подъёма»
export const isWounded = (hp = boss.hp) => hp <= boss.maxHp * BOSS_RAGE.healthShare || !!difficulty().rage;

export const isEnraged = () => isBossFight() && isWounded();

export const hasCurse = (kind: ThrowKind) => (boss.curses[kind] ?? 0) > 0;

export const bossTricks = () => [...BOSSES[boss.key!].tricks, ...(boss.extra ? [boss.extra] : [])];

// Засечки на здоровье через равные доли, сверху вниз: 5 штук это 5/6, 4/6 и так далее
export function notchShares() {
  const { notches } = bossLevel();
  return Array.from({ length: notches }, (_, i) => (notches - i) / (notches + 1));
}

// столбец, над которым висит середина предмета
export const itemCenter = (item: BossItem) => item.col + (item.wide - 1) / 2;

// куда сейчас надо отбивать: к той точке, где босс
export const bossSide = () => Math.round(boss.x);

// пластинка меняет стороны местами
export const steer = (dx: number) => (hasCurse('vinyl') ? -dx : dx);

// раз в сколько мс снизу поднимается мусор: чем сильнее босс, тем чаще
export function junkPause(key: BossKey) {
  const [weak, strong] = bossLevel().junkMs;
  return Math.round(weak + ((strong - weak) * BOSS_ORDER.indexOf(key)) / (BOSS_ORDER.length - 1));
}

// игрок держит фигуру слишком долго
export const isStalling = () => boss.pieceMs > BOSS_JUNK.stallMs;

// во сколько раз быстрее обычного лезет мусор
export const junkSpeed = () => (isStalling() ? BOSS_JUNK.faster : isEnraged() ? BOSS_RAGE.junkSpeed : 1);

// призрак этого босса пришёл к Королю и ещё не тает
export const isSummoned = (key: BossKey) => boss.summon?.key === key && boss.summon.stage !== 'fade';

// действует правило второй фазы этого босса: своей или у призрака
export const inPhase = (key: BossKey) =>
  boss.isSecondPhase && !boss.dying && (boss.key === key || isSummoned(key));

// Кого Король может позвать. Если некого, на засечках остаются его обычные приёмы
export const ghosts = () =>
  boss.key === 'king' && inPhase('king')
    ? BOSS_ORDER.filter(k => k !== 'king' && (!run.active || run.trophies.includes(k)))
    : [];

// столбец занят щупальцем
export const isGrabbed = (x: number) => boss.grab?.stage === 'hold' && boss.grab.col === x;

// пока щупальце держит столбец, ряд почти не собрать, поэтому мусор ждёт
export const isJunkPaused = () => boss.grab?.stage === 'hold';

// фигура из Hold у Бабиздюли, обмен закрыт
export const isHoldStolen = () => boss.theft?.stage === 'away';

export const isShorted = (what: ToolKey | 'hold') => (boss.shorted[what] ?? 0) > 0;

// Левый верхний угол коробки на поле. Не выдаёт, что внутри: место у любой фигуры одно и то же
export function boxCorner(p: Piece): Point {
  const { width } = SURPRISE_BOX,
    spawnX = (BOARD_COLUMNS - p.m[0].length) >> 1,
    middle = (BOARD_COLUMNS - width) >> 1;
  // у палки в матрице сверху пустой ряд
  return [clamp(p.x - spawnX + middle, 0, BOARD_COLUMNS - width), p.y + (p.t === PIECE.I ? 1 : 0)];
}
