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

// Ближайший важный приём и всё, что сработает до него, по порядку. Важных нет: просто ближайшие
export function nearestWorks<W>(plan: PlannedWork<W>[], matters: (work: W) => boolean = () => true) {
  const important = plan.filter(({ work }) => matters(work)),
    locks = Math.min(...(important.length ? important : plan).map(item => item.locks)),
    works = plan.filter(item => item.locks <= locks).sort((a, b) => a.locks - b.locks);
  return { locks, works: works.map(({ work }) => work) };
}
