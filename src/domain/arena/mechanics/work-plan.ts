/** план приёмов: что объявлено и через сколько укладок сработает */
export interface PlannedWork<W> {
  work: W;
  locks: number; // сколько укладок осталось
  notice: number; // сколько было при объявлении: по ней картинка рисует риски
}

export const planWork = <W>(work: W, locks: number): PlannedWork<W> => ({ work, locks, notice: locks });

// Фигура уложена. Возвращает то, чему пора случиться, остальное ждёт дальше
export function countLock<W>(plan: PlannedWork<W>[]) {
  const next = plan.map(item => ({ ...item, locks: item.locks - 1 }));
  return {
    due: next.filter(({ locks }) => locks <= 0).map(({ work }) => work),
    waiting: next.filter(({ locks }) => locks > 0),
  };
}

// что сработает раньше всего; при равном сроке всё вместе
export function nearestWorks<W>(plan: PlannedWork<W>[]) {
  const locks = Math.min(...plan.map(item => item.locks));
  return { locks, works: plan.filter(item => item.locks === locks).map(({ work }) => work) };
}
