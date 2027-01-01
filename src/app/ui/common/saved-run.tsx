/** строка о сохранённом забеге */
import type { SavedRun } from '../../../domain/types';
import { plural } from '../../../domain/common/utils';
import { DIFFICULTIES } from '../../../domain/config/shared/difficulty-levels';
import { floorBossName, runFloors } from '../../../domain/rules/run-floors';

export function SavedRunInfo({ saved }: { saved: SavedRun }) {
  const { floor, lives, climb, step, level } = saved.run;
  const place = climb ? `Ступень ${step}` : DIFFICULTIES[level].name;
  return (
    <p id="savedRun">
      {`Забег сохранён. ${place}, этаж ${floor} из ${runFloors(saved.run)}, `}
      {`${plural(lives, 'сердце', 'сердца', 'сердец')}. Впереди: ${floorBossName(saved.run)}`}
    </p>
  );
}
