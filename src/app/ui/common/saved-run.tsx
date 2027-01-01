/** строка о сохранённом забеге */
import type { SavedRun } from '../../../domain/types';
import { plural } from '../../../domain/common/utils';
import { DIFFICULTIES } from '../../../domain/config/shared/difficulty-levels';
import { RUN_FLOORS } from '../../../domain/config/modes/rogue-floors';
import { BOSSES } from '../../../domain/content/bosses';

export function SavedRunInfo({ saved }: { saved: SavedRun }) {
  const { floor, lives, bosses, climb, step, level } = saved.run;
  const place = climb ? `Ступень ${step}` : DIFFICULTIES[level].name;
  return (
    <p id="savedRun">
      {`Забег сохранён. ${place}, этаж ${floor} из ${RUN_FLOORS}, `}
      {`${plural(lives, 'сердце', 'сердца', 'сердец')}. Впереди: ${BOSSES[bosses[floor - 1]].name}`}
    </p>
  );
}
