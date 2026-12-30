/** волны: обломки упали, собрались ряды, без них упало остальное, и так до тишины */
// Обычная очистка (clear-rows) сдвигает столбцы и провалила бы постройку сквозь опору. Здесь ряд просто
// исчезает, а дальше действует одно правило: падает то, что ни на чём не стоит
import type { Point } from '../../types';
import { type AnyBattle, after, emit, hit } from '../battle';
import { type ArenaField, takeBlocks } from '../field';
import { fullLines } from '../lines';
import { CLEAR_MS } from './clear-rows';
import { type CollapseEvent, collapse, dropLoose } from './collapse';

export type WaveEvent = CollapseEvent | { kind: 'wave'; wave: number; lines: number; source: string };

export interface WaveOptions {
  fallMs: (step: number) => number;
  damage: (lines: number, wave: number) => number; // wave: с единицы
  source: string; // чем ударили, уйдёт в событие урона
  done: () => void;
}

function takeFullRows(field: ArenaField) {
  const lines = fullLines(field),
    cells = lines.flatMap(y => Array.from({ length: field.width }, (_, x): Point => [x, y]));
  return { lines, blocks: takeBlocks(field, cells) };
}

export function runWaves(battle: AnyBattle, options: WaveOptions, wave = 1) {
  const { fallMs, damage, source, done } = options;
  const clear = () => {
    if (!fullLines(battle.field).length) {
      done();
      return;
    }
    after(battle, CLEAR_MS, () => {
      const { lines, blocks } = takeFullRows(battle.field);
      emit(battle, { kind: 'cleared', blocks, lines: lines.length });
      emit(battle, { kind: 'wave', wave, lines: lines.length, source });
      hit(battle, damage(lines.length, wave), source, [battle.field.width / 2, lines[lines.length >> 1]]);
      if (battle.status === 'play') runWaves(battle, options, wave + 1);
    });
  };
  collapse(battle, { fallMs, done: clear });
}

// То же самое сразу и без боя: для предсказания. beforeClear зовётся, пока собранные ряды ещё на поле
export function settleWaves(field: ArenaField, beforeClear: (lines: number[]) => void = () => {}) {
  let lines = 0,
    waves = 0;
  for (;;) {
    while (dropLoose(field).length);
    const full = fullLines(field);
    if (!full.length) return { lines, waves };
    beforeClear(full);
    takeFullRows(field);
    lines += full.length;
    waves++;
  }
}
