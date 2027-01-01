/** какие клавиши что делают в бою с легендарным боссом */
import type { Action } from '../../../domain/types';
import type { ArenaAction, Legend } from '../../../domain/arena/legend';
import { DEFAULT_BINDS, SPARE_BINDS } from '../../../domain/config/shared/keyboard-keys';
import { legend, settings } from '../../../domain/state/state';
import { keyName } from '../key-names';

// Фигура летит в четыре стороны, поэтому стрелки всегда означают стороны, что бы на них ни назначили
const ARROWS: Record<string, ArenaAction> = {
  ArrowLeft: 'left',
  ArrowRight: 'right',
  ArrowUp: 'up',
  ArrowDown: 'down',
};
const POWERS: Record<string, ArenaAction> = { KeyF: 'power', KeyQ: 'powerLeft', KeyE: 'powerRight' };

// стрелки и приёмы этого босса; F, Q и E без приёма остаются игроку
export const reservedAction = (code: string, { powers }: Legend): ArenaAction | undefined =>
  ARROWS[code] ?? (powers?.[POWERS[code]] ? POWERS[code] : undefined);

// Клавиши игрока для действия. Все заняты боссом: на этот бой возвращаются обычные или запасные
export function arenaCodes(action: Action, logic: Legend) {
  const isFree = (code: string) => !reservedAction(code, logic),
    chosen = settings.binds[action].filter(isFree);
  if (chosen.length) return chosen;
  const taken = Object.values(settings.binds).flat();
  return [...DEFAULT_BINDS[action], ...(SPARE_BINDS[action] ?? [])].filter(
    code => isFree(code) && !taken.includes(code),
  );
}

// подпись на кнопке: в бою с легендой часть клавиш занимает босс
export const capOf = (action: Action) =>
  keyName((legend.logic ? arenaCodes(action, legend.logic) : settings.binds[action])[0] ?? '');

export const arenaKeyNames = (action: Action, logic: Legend) =>
  arenaCodes(action, logic).map(keyName).join(' / ') || 'не задано';
