/** цвета и пейзаж каждого вида */
import type { ThemeKey } from '../../../domain/types';

export interface Theme {
  sky: string[];
  far: string;
  near: string;
  light: string;
  bg: string;
  panel: string;
  line: string;
  well: string;
  fg: string;
  dim: string;
  accent: string;
}

// Вид игры зависит от режима и темы вопросов так же, как музыка: цвета интерфейса и пейзаж на фоне.
// sky: полосы неба сверху вниз; far, near: дальний и ближний силуэты; light: окна, огни, блики
export const THEMES: Record<ThemeKey, Theme> = {
  circus: {
    sky: ['#0f1c3a', '#1c2f5c', '#3a4f86', '#f0a35a'],
    far: '#24386b',
    near: '#0b1429',
    light: '#ffe08a',
    bg: '#0e1830',
    panel: '#1b2748',
    line: '#3f5590',
    well: '#0a1122',
    fg: '#f7f5ff',
    dim: '#b0bee6',
    accent: '#ffd23f',
  },
  city: {
    sky: ['#1f1d36', '#3a2a4f', '#7a3f5d', '#d9705a'],
    far: '#2f2447',
    near: '#17132a',
    light: '#ffd479',
    bg: '#1a1730',
    panel: '#211b36',
    line: '#4a3b66',
    well: '#110e1e',
    fg: '#f6efff',
    dim: '#b8abd4',
    accent: '#ffc94d',
  },
  jungle: {
    sky: ['#0d2b2a', '#14463a', '#2f6b45', '#9aa84a'],
    far: '#1d5238',
    near: '#0b2820',
    light: '#ffe08a',
    bg: '#0b2320',
    panel: '#10302a',
    line: '#2f6450',
    well: '#081a17',
    fg: '#effaef',
    dim: '#9fc9b2',
    accent: '#ffb52e',
  },
  island: {
    sky: ['#2b2a63', '#8a3d7a', '#e8685a', '#ffc46b'],
    far: '#7a3a6a',
    near: '#2a1838',
    light: '#fff0a8',
    bg: '#241433',
    panel: '#3a2047',
    line: '#7a4a7d',
    well: '#1a0f26',
    fg: '#fff4ea',
    dim: '#dcb6cf',
    accent: '#ffb84d',
  },
  tower: {
    sky: ['#0c1226', '#17264a', '#28507a', '#5fa3a8'],
    far: '#1d3a5c',
    near: '#0a1020',
    light: '#ffe08a',
    bg: '#0d1428',
    panel: '#182440',
    line: '#3a5580',
    well: '#090e1c',
    fg: '#f3f7ff',
    dim: '#a9bddb',
    accent: '#6fe3b0',
  },
  ocean: {
    sky: ['#2a8f9e', '#1a6c86', '#114a6b', '#0b2d4a'],
    far: '#0f5570',
    near: '#07273d',
    light: '#bff3ec',
    bg: '#08263b',
    panel: '#0c3149',
    line: '#286a87',
    well: '#061a29',
    fg: '#ecfaff',
    dim: '#9accdd',
    accent: '#ff8f6b',
  },
  cave: {
    sky: ['#1a1512', '#241c17', '#2f241c', '#3a2c20'],
    far: '#4a3828',
    near: '#100c0a',
    light: '#ffb347',
    bg: '#17120f',
    panel: '#2a211b',
    line: '#604c3b',
    well: '#120e0b',
    fg: '#fbf3ea',
    dim: '#c9b29c',
    accent: '#ff9a3c',
  },
  castle: {
    sky: ['#14060a', '#2c0b12', '#64141a', '#d2431f'],
    far: '#3a0d14',
    near: '#10050a',
    light: '#ffcf4a',
    bg: '#1a080d',
    panel: '#2a0e14',
    line: '#6d2631',
    well: '#11050a',
    fg: '#fff0ec',
    dim: '#dba3a0',
    accent: '#ff7443',
  },
  club: {
    sky: ['#10121c', '#171a2c', '#1f2340', '#2a2c58'],
    far: '#3b3f78',
    near: '#0a0b14',
    light: '#ff5fa2',
    bg: '#10121e',
    panel: '#191b2e',
    line: '#454980',
    well: '#0a0b14',
    fg: '#f3f3ff',
    dim: '#aeb2dc',
    accent: '#ff6fab',
  },
  arena: {
    sky: ['#071a1c', '#0b2a2e', '#0f4044', '#14595a'],
    far: '#1c6a69',
    near: '#04100f',
    light: '#3fe0d0',
    bg: '#07191b',
    panel: '#0d2628',
    line: '#2a6063',
    well: '#051113',
    fg: '#effdfb',
    dim: '#9dcac8',
    accent: '#e9df4c',
  },
  peak: {
    sky: ['#161a3c', '#34346e', '#8a5a8c', '#f2a07a'],
    far: '#4a4a86',
    near: '#141733',
    light: '#fff1d0',
    bg: '#14183a',
    panel: '#20254e',
    line: '#4d558f',
    well: '#0d1029',
    fg: '#f6f6ff',
    dim: '#b4badf',
    accent: '#7fe9e0',
  },
};
