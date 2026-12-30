/** Сингулярность: размеры, цвета и постоянное движение каждой стадии */
import type { Point } from '../../../../domain/types';

export const CELL = 30;
export const MARGIN = 40; // кромка вокруг поля: стрелки входа
export const PIXEL = CELL / 10; // тот же «пиксель», что у блоков
export const LAYER = 132; // сторона мелкого холста с боссом, в его пикселях
export const MIDDLE = LAYER / 2;
export const CELL_PIXELS = CELL / PIXEL;

export const MINT = '#9dffe0'; // всё, чего добился игрок
export const DANGER = '#ff4d6a';
export const ENTRY = '#eef0ff';

export interface StageLook {
  light: string; // цвет стадии: чем ближе конец, тем горячее
  hot: string;
  halo: string; // свет вокруг тела
  edge: string; // ребро куба
  plate: string;
  bevels: { down: string; left: string; up: string; right: string }; // грань по полёту, которым в неё бьют
  well: string;
  grid: string;
  eye: { width: number; height: number; iris: number; pupil: Point };
  breathMs: number;
  blinkMs: number; // 0: не моргает
  glow: number; // радиус света в клетках
  pull: number; // прогиб сетки в клетках
  twist: number;
}

const DARK_CUBE = {
  plate: '#1a1530',
  bevels: { down: '#40357a', left: '#241b47', up: '#181233', right: '#322860' },
};

export const STAGES: StageLook[] = [
  {
    ...DARK_CUBE,
    light: '#7f6cf0',
    hot: '#d8d0ff',
    halo: '#7f6cf0',
    edge: '#5a4bb0',
    well: '#090b17',
    grid: '#8f97ff1c',
    eye: { width: 28, height: 8, iris: 5, pupil: [1, 4] },
    breathMs: 4200,
    blinkMs: 5200,
    glow: 5,
    pull: 0.35,
    twist: 0,
  },
  {
    ...DARK_CUBE,
    plate: '#1d1130',
    bevels: { down: '#4a2c78', left: '#28164a', up: '#1b0f33', right: '#381f60' },
    light: '#d45cff',
    hot: '#ffe3ff',
    halo: '#d45cff',
    edge: '#8a3fc0',
    well: '#0b0a18',
    grid: '#d79bff1e',
    eye: { width: 32, height: 20, iris: 8, pupil: [1, 7] },
    breathMs: 3500,
    blinkMs: 6500,
    glow: 6,
    pull: 0.55,
    twist: 0.05,
  },
  {
    plate: '#160d20',
    bevels: { down: '#46264f', left: '#26132f', up: '#1b0d22', right: '#341b3d' },
    light: '#ff5fa2',
    hot: '#ffe0ec',
    halo: '#ff5fa2',
    edge: '#b03f78',
    well: '#0d0915',
    grid: '#ff9cc822',
    eye: { width: 24, height: 19, iris: 7, pupil: [1, 6] },
    breathMs: 2900,
    blinkMs: 8000,
    glow: 6.5,
    pull: 1,
    twist: 0.12,
  },
  {
    plate: '#1f1620',
    bevels: { down: '#5c3a3e', left: '#331f28', up: '#26171f', right: '#472c33' },
    light: '#ffa94a',
    hot: '#fff0cf',
    halo: '#ff8a3c',
    edge: '#c76a3c',
    well: '#0e0a12',
    grid: '#ffc58a22',
    eye: { width: 24, height: 23, iris: 9, pupil: [1, 8] },
    breathMs: 2300,
    blinkMs: 11_000,
    glow: 7.5,
    pull: 1.3,
    twist: 0.25,
  },
  {
    plate: '#000000',
    bevels: { down: '#000000', left: '#000000', up: '#000000', right: '#000000' },
    light: '#fff4dc',
    hot: '#ffffff',
    halo: '#ff8f5a',
    edge: '#8fd8ff',
    well: '#08090f',
    grid: '#cfe9ff26',
    eye: { width: 52, height: 52, iris: 20, pupil: [2, 14] },
    breathMs: 1800,
    blinkMs: 0,
    glow: 9,
    pull: 1.9,
    twist: 0.4,
  },
];

const channels = (hex: string) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
export function blend(from: string, to: string, k: number) {
  const [a, b] = [channels(from), channels(to)];
  return (
    '#' +
    a
      .map((v, i) =>
        Math.round(v + (b[i] - v) * k)
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')
  );
}
