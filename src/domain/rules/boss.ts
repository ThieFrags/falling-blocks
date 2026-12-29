/** что сейчас с боссом */
import type { BossItem, ThrowKind } from '../types';
import { BOSS_RAGE } from '../config/modes/boss-fight';
import { BOSSES } from '../content/bosses';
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

export const bossItems = () => [...BOSSES[boss.key!].items, ...(boss.extra ? [boss.extra] : [])];

// столбец, над которым висит середина предмета
export const itemCenter = (item: BossItem) => item.col + (item.wide - 1) / 2;

// куда сейчас надо отбивать: к той точке, где босс
export const bossSide = () => Math.round(boss.x);

// пластинка меняет стороны местами
export const steer = (dx: number) => (hasCurse('vinyl') ? -dx : dx);
