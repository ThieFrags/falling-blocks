/** лучший этаж рогалика */
import { RUN_FLOORS } from '../../config/modes/rogue-floors';
import { loadNumber, save } from '../../ports/saves';
import { run } from '../../state/state';
import { ROGUE_FLOORS } from '../../rules/run-floors';

// Раньше забег кончался на Короле, и победа хранилась как этаж 7. Чтобы старая победа осталась победой,
// этажи легенд сдвинуты: седьмой хранится как 8, восьмой как 9, девятый как 10, пройденный забег как 11
const OLD_WIN = RUN_FLOORS + 1;
const WIN = ROGUE_FLOORS + 2;
const markOf = (floor: number) => (floor > RUN_FLOORS ? floor + 1 : floor);

export const saveRunBest = (isWon: boolean) =>
  save('run-best', Math.max(loadNumber('run-best', 0), isWon ? WIN : markOf(run.floor)));

// floor 0: забегов ещё не было
export function runBest() {
  const mark = loadNumber('run-best', 0);
  return {
    isWon: mark === OLD_WIN || mark >= WIN,
    floor: Math.min(ROGUE_FLOORS, mark > RUN_FLOORS ? mark - 1 : mark),
  };
}
