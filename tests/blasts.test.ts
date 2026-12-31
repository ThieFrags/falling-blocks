// Взрывы на поле из effects/blasts: только на видеокарте и без лишнего при уменьшенном движении.
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { fieldWave } from '../src/app/canvas/field/blasts';
import { fx } from '../src/app/canvas/field/fx';
import { graphics } from '../src/app/canvas/pixi/page-canvas';
import { blastCells, blastRows, tickBlasts } from '../src/app/effects/blasts';
import type { Point } from '../src/domain/types';

const setCalm = (isCalm: boolean) => vi.stubGlobal('matchMedia', () => ({ matches: isCalm }));
const kinds = () => [...new Set(fx.blasts.map(({ kind }) => kind))].sort();
const wholeField = Array.from({ length: 200 }, (_, i): Point => [i % 10, Math.floor(i / 10)]);

beforeEach(() => {
  graphics.isOnGpu = true;
  fx.blasts = [];
  setCalm(false);
});
afterEach(() => {
  graphics.isOnGpu = false;
  vi.unstubAllGlobals();
});

it('на обычном холсте взрывов нет', () => {
  graphics.isOnGpu = false;
  blastRows([16, 17, 18, 19]);
  blastCells(wholeField);
  expect(fx.blasts).toEqual([]);
});

it('ряд даёт вспышку, осколки и дым, волна идёт только за четыре', () => {
  blastRows([17, 18, 19]);
  expect(kinds()).toEqual(['band', 'puff', 'shard']);
  blastRows([16, 17, 18, 19]);
  expect(kinds()).toContain('wave');
});

it('при уменьшенном движении остаётся только вспышка ряда', () => {
  setCalm(true);
  blastRows([16, 17, 18, 19]);
  blastCells(wholeField);
  expect(kinds()).toEqual(['band']);
});

it('осколков не бывает больше предела, и все они исчезают', () => {
  for (let i = 0; i < 5; i++) blastCells(wholeField);
  expect(fx.blasts.length).toBeLessThanOrEqual(900);
  for (let i = 0; i < 80; i++) tickBlasts(16);
  expect(fx.blasts).toEqual([]);
});

it('волна толкает от середины и не трогает то, до чего не дошла', () => {
  expect(fieldWave()).toBeNull();
  blastRows([16, 17, 18, 19]); // середина: 150, 540
  tickBlasts(140);
  const shift = fieldWave()!;
  expect(shift(270, 540)[0]).toBeGreaterThan(2);
  expect(shift(30, 540)[0]).toBeLessThan(-2);
  expect(shift(150, 0)).toEqual([0, 0]);
});
