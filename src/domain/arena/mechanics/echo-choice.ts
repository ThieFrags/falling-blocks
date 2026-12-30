/** эхо: из записанных ходов выбирается тот, чья копия сейчас поднимет самый высокий столбец */
import { vectorOf } from '../direction';
import type { ArenaField } from '../field';
import { flyerCells } from '../flight';
import { aimCopy } from './copy-drop';
import type { MoveRecord } from './move-record';

const NO_DANGER = -1; // копии нет места: она рассыплется и ничего не поднимет

// На сколько клеток от опоры поднимется верх копии, если уронить её сейчас
export function copyHeight(field: ArenaField, record: MoveRecord) {
  const { to, isCramped } = aimCopy(field, record);
  if (isCramped) return NO_DANGER;
  const [dx, dy] = vectorOf(to.dir),
    floor = Math.max(0, dx * (field.width - 1), dy * (field.height - 1));
  return Math.max(...flyerCells(to).map(([x, y]) => floor - (x * dx + y * dy) + 1));
}

// номер в records; при равенстве более ранний, −1 для пустой записи
export function mostDangerous(field: ArenaField, records: MoveRecord[]) {
  const heights = records.map(record => copyHeight(field, record));
  return heights.indexOf(Math.max(...heights));
}
