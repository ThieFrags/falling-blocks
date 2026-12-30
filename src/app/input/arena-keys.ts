/** клавиши боя с легендарным боссом: общие для игры и стенда боссов */
import type { Action } from '../../domain/types';
import type { ArenaAction, Legend } from '../../domain/arena/legend';
import { keys } from '../../domain/common/utils';
import { settings } from '../../domain/state/state';
import { arenaCodes, reservedAction } from '../ui/legends/arena-codes';

type Press = (action: ArenaAction, isRepeat?: boolean) => void;

const CHOSEN = {
  left: 'left',
  right: 'right',
  down: 'down',
  drop: 'drop',
  rot: 'cw',
  ccw: 'ccw',
  half: 'half',
  hold: 'hold',
} satisfies Partial<Record<Action, ArenaAction>>;
const REPEATED: ArenaAction[] = ['left', 'right', 'up', 'down'];
const MIN_REPEAT_MS = 1; // мгновенный повтор в настройках: за кадр фигура успевает до стены

const arenaActionOf = (code: string, legend: Legend): ArenaAction | undefined => {
  const chosen = keys(CHOSEN).find(action => arenaCodes(action, legend).includes(code));
  return reservedAction(code, legend) ?? (chosen && CHOSEN[chosen]);
};

// Удерживаемые стрелки, последняя едет: пауза, потом быстрый повтор. Отпустил её, и едет предыдущая
let held: { code: string; action: ArenaAction }[] = [];
let repeatIn = 0;

export function pressArenaKey(e: KeyboardEvent, legend: Legend, press: Press) {
  const action = arenaActionOf(e.code, legend);
  if (!action) return;
  e.preventDefault();
  if (e.repeat) return;
  press(action);
  if (!REPEATED.includes(action)) return;
  held.push({ code: e.code, action });
  repeatIn = settings.das;
}

export function releaseArenaKey(code: string) {
  if (held.at(-1)?.code === code) repeatIn = settings.das;
  held = held.filter(key => key.code !== code);
}
export const releaseArenaKeys = () => void (held = []);

export function tickArenaKeys(ms: number, press: Press) {
  const last = held.at(-1);
  if (!last) return;
  repeatIn -= ms;
  while (repeatIn <= 0) {
    repeatIn += Math.max(settings.arr, MIN_REPEAT_MS);
    press(last.action, true);
  }
}
