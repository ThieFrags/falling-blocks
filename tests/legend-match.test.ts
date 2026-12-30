// Бои с легендарными боссами в «Битве»: заставка, пауза, БОСС РАШ, сохранение побед.
import { beforeEach, expect, test, vi } from 'vitest';
import { hit } from '../src/domain/arena/battle';
import { lose } from '../src/domain/arena/legend';
import { storage } from '../src/domain/ports/ports';
import { legend } from '../src/domain/state/state';
import {
  closeLegend,
  pressLegend,
  selectLegend,
  setLegendPause,
  skipLegendIntro,
} from '../src/domain/mechanics/legends/legend-control';
import { LEGEND_ORDER } from '../src/domain/mechanics/legends/legend-list';
import { legendWins, startLegend, tickLegend } from '../src/domain/mechanics/legends/legend-match';

const saved: Record<string, string> = {};
beforeEach(() => {
  for (const key of Object.keys(saved)) delete saved[key];
  vi.mocked(storage.load).mockImplementation(key => saved[key] ?? null);
  vi.mocked(storage.save).mockImplementation((key, value) => void (saved[key] = value));
  closeLegend();
});

const FRAME_MS = 50;
function waitFor(isDone: () => boolean) {
  for (let i = 0; i < 2000 && !isDone(); i++) tickLegend(FRAME_MS);
  expect(isDone()).toBe(true);
}
const begin = (choice: Parameters<typeof selectLegend>[0]) => {
  selectLegend(choice);
  startLegend();
  skipLegendIntro();
};
const win = () => {
  hit(legend.battle!, legend.battle!.hp, 'test');
  tickLegend(FRAME_MS);
};

test('заставка идёт сама, во время неё бой стоит, пропуск сразу начинает бой', () => {
  selectLegend('keeper');
  startLegend();
  tickLegend(FRAME_MS);
  expect(legend.stage).toBe('intro');
  expect(legend.battle!.flyer).toBeNull();
  waitFor(() => legend.stage === 'fight');
  startLegend();
  expect(legend.stage).toBe('intro');
  skipLegendIntro();
  expect(legend.stage).toBe('fight');
});

test('на паузе не идут ни бой, ни заставка, и клавиши не действуют', () => {
  begin('magnitude');
  waitFor(() => legend.battle!.stage === 'flight');
  setLegendPause(true);
  const { x, y } = legend.battle!.flyer!;
  pressLegend('left');
  for (let i = 0; i < 100; i++) tickLegend(FRAME_MS);
  expect(legend.battle!.flyer).toMatchObject({ x, y });
  setLegendPause(false);
  pressLegend('left');
  expect(legend.battle!.flyer!.x).toBe(x - 1);
});

test('победа над одним сохраняется и заканчивает бой', () => {
  begin('eater');
  win();
  expect(legendWins()).toEqual(['eater']);
  waitFor(() => legend.stage === 'over');
  expect(legend.key).toBe('eater');
});

test('БОСС РАШ: все по порядку, Сингулярность последней', () => {
  begin('rush');
  const met = [];
  for (const key of LEGEND_ORDER) {
    met.push(legend.key);
    expect(legend.key).toBe(key);
    skipLegendIntro();
    win();
    waitFor(() => legend.stage === 'intro' || legend.stage === 'over');
  }
  expect(met.at(-1)).toBe('singularity');
  expect(legend.stage).toBe('over');
  expect(saved['legend-rush']).toBe('1');
  expect(legendWins()).toHaveLength(LEGEND_ORDER.length);
});

test('БОСС РАШ: поражение возвращает к первому боссу', () => {
  begin('rush');
  win();
  waitFor(() => legend.round === 1);
  skipLegendIntro();
  lose(legend.battle!);
  waitFor(() => legend.stage === 'over');
  expect(saved['legend-rush']).toBeUndefined();
  startLegend();
  expect(legend.key).toBe(LEGEND_ORDER[0]);
});

test('испорченное сохранение побед не мешает', () => {
  saved['legend-wins'] = '["eater","кто-то",7]';
  expect(legendWins()).toEqual(['eater']);
  saved['legend-wins'] = '{';
  expect(legendWins()).toEqual([]);
});
