// Холсты страницы рисует кисть: `paintCanvas` из canvas/pixi/page-canvas. Сам холст остаётся там, где рождаются спрайты.
import { expect, it } from 'vitest';

const files = import.meta.glob<string>('../src/app/**/*.{ts,tsx}', {
  query: '?raw',
  import: 'default',
  eager: true,
});

// папки и файлы, где картинку рисуют один раз или заново на маленьком холсте, а показывает её кисть
const SPRITES = [
  'canvas/pixi/',
  'canvas/sprites/',
  'canvas/items/',
  'canvas/scenery/scene.ts', // пейзаж
  'canvas/field/cat.ts',
  'canvas/field/particles.ts', // пятно света
  'canvas/legends/',
  'effects/shows/', // шар, знак и лучи радуги
  'effects/glow/', // картинки слоя света
  'effects/legends/portraits.ts',
  'ui/screens/menu.tsx', // неподвижные картинки карточек
  'ui/screens/setup.tsx',
];

it('страницу рисует кисть, а не холст', () => {
  const strangers = Object.entries(files)
    .filter(([, text]) => text.includes('getContext('))
    .map(([path]) => path.replace('../src/app/', ''))
    .filter(path => !SPRITES.some(known => path.startsWith(known)));
  expect(strangers).toEqual([]);
});

it('холст страницы не берут напрямую', () => {
  const direct = Object.entries(files)
    .filter(
      ([path, text]) => !path.includes('/pixi/') && /\$<HTMLCanvasElement>\([^)]*\)\.getContext/.test(text),
    )
    .map(([path]) => path);
  expect(direct).toEqual([]);
});
