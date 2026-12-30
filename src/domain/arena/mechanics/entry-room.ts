/** примерка хода: копия поля и проверка, что после него на вход поместится любая фигура */
import { SHAPES } from '../../config/shared/piece-shapes';
import type { Direction } from '../direction';
import type { ArenaField } from '../field';
import { advance, fits, launch } from '../flight';

// ряды новые, блоки те же: двигать и добавлять можно, менять вид самих блоков нельзя
export const copyField = (field: ArenaField): ArenaField => ({
  ...field,
  blocks: field.blocks.map(row => [...row]),
});

// каждая фигура входит с этой стороны и может пролететь ещё depth клеток
export const hasEntryRoom = (field: ArenaField, dir: Direction, depth = 0) =>
  SHAPES.every((_, t) => {
    const flyer = launch(field, t, '', 0, dir);
    if (!fits(field, flyer)) return false;
    for (let i = 0; i < depth; i++) if (!advance(field, flyer)) return false;
    return true;
  });
