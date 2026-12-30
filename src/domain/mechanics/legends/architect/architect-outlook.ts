/** что покажет чертёж: где окажется постройка после ближайшего приёма */
import type { ArchitectBattle, Work } from './architect-works';
import { type Forecast, foresee } from '../../../arena/mechanics/collapse-forecast';
import { landingOf, place } from '../../../arena/flight';
import { nearestWorks } from '../../../arena/mechanics/work-plan';
import { applyWork } from './architect-works';

export interface Outlook extends Forecast {
  locks: number;
  works: Work[];
}

// Летящая фигура входит в расчёт там, куда она сейчас упадёт
export function outlookOf({ field, flyer, plan, deck }: ArchitectBattle): Outlook | null {
  if (!plan.length) return null;
  const { locks, works } = nearestWorks(plan, work => work.kind !== 'scaffold');
  // леса сами ничего не роняют, поэтому смотрим сразу дальше
  let standing = deck;
  const forecast = foresee(
    field,
    works.map(work => copy => void (standing = applyWork(copy, work, standing))),
    copy => void (flyer && place(copy, landingOf(copy, flyer))),
  );
  return { ...forecast, locks, works };
}
