/** что сейчас с боссом */
import type { BossItem, BossKey, ThrowKind, ToolKey } from '../types';
import { BOSS_JUNK, BOSS_RAGE } from '../config/modes/boss-fight';
import { BOSSES, BOSS_ORDER } from '../content/bosses';
import { boss } from '../state/state';
import { difficulty } from './difficulty';

export const isBossFight = () => boss.key !== null;

export const isHardBoss = () => boss.mode in BOSSES;

// выбран отдельно, а не в БОСС РАШ или забеге
export const bossLevel = () => difficulty().boss;

// злится сам: мало здоровья или такая ступень «Подъёма»
export const isWounded = (hp = boss.hp) => hp <= boss.maxHp * BOSS_RAGE.healthShare || !!difficulty().rage;

export const isEnraged = () => isBossFight() && (isWounded() || boss.rageLeft > 0);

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

// идёт вторая фаза этого босса
export const inPhase = (key: BossKey) => boss.key === key && boss.isSecondPhase && !boss.dying;

// столбец занят щупальцем
export const isGrabbed = (x: number) => boss.grab?.stage === 'hold' && boss.grab.col === x;

export const isShorted = (what: ToolKey | 'hold') => (boss.shorted[what] ?? 0) > 0;
