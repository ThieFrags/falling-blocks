/** объёмные модели предметов */
import type { ThrowKind } from '../../../domain/types';

// Объёмные модели предметов: цвет точки (x вправо, y вверх, z к зрителю, примерно от −1 до 1) или null.
export const inBall = (x: number, y: number, z: number, r: number) => x * x + y * y + z * z < r * r;
export const inTube = (a: number, b: number, h: number, r: number, from: number, to: number) =>
  a * a + b * b < r * r && h > from && h < to; // цилиндр вдоль h
export const inBox = (x: number, y: number, z: number, a: number, b: number, c: number) =>
  Math.abs(x) < a && Math.abs(y) < b && Math.abs(z) < c;
export const inRing = (a: number, b: number, h: number, R: number, r: number) =>
  (Math.hypot(a, b) - R) ** 2 + h * h < r * r; // бублик в плоскости a, b
export const bumps = (x: number, y: number, z: number) =>
  Math.sin(x * 5 + 1) * Math.sin(y * 4.3 + 2) * Math.sin(z * 4.7);
export const sector = (a: number, b: number, n: number) =>
  Math.floor(((Math.atan2(a, b) + Math.PI) / (2 * Math.PI)) * n);

// null: в этой точке пусто
export type Model = (x: number, y: number, z: number) => string | null;
export const MODELS: Record<ThrowKind, Model> = {
  // Гад из табакерки
  ball(x, y, z) {
    if (!inBall(x, y, z, 0.95)) return null;
    if (Math.abs(y) > 0.84) return '#ffd23f';
    return ['#e5303a', '#fff4e6', '#2f7fe0', '#fff4e6', '#2fae5a', '#fff4e6'][sector(x, z, 6) % 6];
  },
  cake(x, y, z) {
    if (inBall(x, y - 0.82, z, 0.2)) return '#e5303a';
    const wave = 0.1 * Math.sin(Math.atan2(x, z) * 7);
    if (inTube(x, z, y, 0.6, 0.05, 0.64)) return y > 0.42 + wave ? '#fff4f7' : '#ff8fb8';
    if (inTube(x, z, y, 0.98, -0.7, 0.05))
      return y > -0.22 + wave ? '#fff4f7' : y > -0.48 ? '#c9803a' : '#8a4f22';
    return null;
  },
  gift(x, y, z) {
    for (const s of [-1, 1])
      if (((x - s * 0.3) / 0.34) ** 2 + ((y - 0.83) / 0.2) ** 2 + (z / 0.2) ** 2 < 1) return '#ffd23f';
    if (y > 0.4 && inBox(x, y - 0.52, z, 0.82, 0.14, 0.82))
      return Math.abs(x) < 0.17 || Math.abs(z) < 0.17 ? '#ffd23f' : '#a86be8';
    if (inBox(x, y + 0.15, z, 0.72, 0.56, 0.72))
      return Math.abs(x) < 0.17 || Math.abs(z) < 0.17 ? '#ffd23f' : '#7a3fc0';
    return null;
  },
  // Баобабыч
  coconut(x, y, z) {
    if (!inBall(x, y * 0.94, z, 0.92)) return null;
    for (const [a, b] of [
      [-0.28, 0.2],
      [0.28, 0.2],
      [0, -0.2],
    ])
      if (z > 0.6 && Math.hypot(x - a, y - b) < 0.16) return '#1f0f07';
    return bumps(x * 2, y * 5, z * 2) > 0.1 ? '#9c6a3c' : '#74451f';
  },
  banana(x, y, z) {
    const a = Math.atan2(y - 0.55, x),
      thick = 0.27 * Math.min(1, 1.25 - Math.abs(a + Math.PI / 2) * 0.62);
    if (a > -0.25 || a < -2.9 || !inRing(x, y - 0.55, z, 0.95, thick)) return null;
    return a > -0.45 || a < -2.7 ? '#6e4a1c' : Math.abs(z) > 0.17 ? '#e0a820' : '#ffd93b';
  },
  hive(x, y, z) {
    const r = 0.92 * Math.sqrt(Math.max(0, 1 - ((y - 0.05) / 0.98) ** 2)) + 0.05 * Math.cos(y * 20);
    if (Math.hypot(x, z) > r) return null;
    if (z > 0.5 && Math.hypot(x, y + 0.25) < 0.24) return '#2c1a08';
    return Math.cos(y * 20) > 0 ? '#ffc648' : '#d98f1e';
  },
  // Бабиздюля
  slipper(x, y, z) {
    const sole = (x / 0.5) ** 2 + ((z - 0.05) / 1.02) ** 2 < 1;
    if (sole && y > -0.3 && y < -0.06)
      return Math.abs(z * 7 - Math.round(z * 7)) < 0.25 ? '#c97f2a' : '#f0a93c';
    if (sole && y >= -0.06 && y < 0 && z < 0.1) return '#ffd98a';
    // верх тапка над носком
    const top = (x / 0.52) ** 2 + ((y + 0.06) / 0.52) ** 2;
    if (z > 0.02 && z < 0.8 && y > -0.1 && top < 1 && top > 0.58)
      return Math.abs(x) < 0.12 ? '#fff4e6' : '#2f9fe0';
    return null;
  },
  pineapple(x, y, z) {
    if (y > 0.42) {
      const a = Math.atan2(x, z),
        r = Math.hypot(x, z),
        leaf = 0.16 + 0.3 * Math.abs(Math.sin(a * 2.5)) * (1.15 - y) + (y - 0.42) * 0.22;
      return y < 1.12 && r < leaf ? (sector(x, z, 10) % 2 ? '#3f9a41' : '#63c04f') : null;
    }
    if ((x / 0.62) ** 2 + ((y + 0.3) / 0.76) ** 2 + (z / 0.62) ** 2 > 1) return null;
    const a = Math.atan2(x, z) * 3.2;
    return Math.abs(Math.sin(a + y * 7)) < 0.28 || Math.abs(Math.sin(a - y * 7)) < 0.28
      ? '#b5711c'
      : '#ffc23a';
  },
  bongo(x, y, z) {
    for (const [s, r] of [
      [-1, 0.42],
      [1, 0.5],
    ]) {
      const a = x - s * 0.5,
        body = r - 0.07 * (1 - y);
      if (inTube(a, z, y, r + 0.03, 0.5, 0.62)) return '#e2e5f7';
      if (inTube(a, z, y, r - 0.03, 0.62, 0.7)) return '#fff0d0';
      if (inTube(a, z, y, body, -0.7, 0.5))
        return Math.abs(y + 0.1) < 0.09 ? '#ffd23f' : s < 0 ? '#c8442f' : '#a8321f';
    }
    return inBox(x, y, z, 0.2, 0.14, 0.14) ? '#6b4526' : null;
  },
  // Капитан Спрут
  anchor(x, y, z) {
    if (inRing(x, y - 0.86, z, 0.2, 0.1)) return '#e8eef5';
    if (inTube(x, z, y, 0.13, -0.85, 0.7) || inTube(y - 0.42, z, x, 0.12, -0.52, 0.52)) return '#b4c0d0';
    const a = Math.atan2(y + 0.05, x);
    if (a < -0.3 && a > -2.84 && inRing(x, y + 0.05, z, 0.82, 0.15)) return '#b4c0d0';
    for (const s of [-1, 1])
      if (Math.abs(z) < 0.16 && Math.abs(x - s * 0.82) + Math.abs(y + 0.16) * 0.8 < 0.3) return '#e8eef5';
    return null;
  },
  puffer(x, y, z) {
    const d = Math.hypot(x, y, z);
    for (const s of [-1, 1]) {
      if (inBall(x - s * 0.34, y - 0.22, z - 0.62, 0.11)) return '#15151f';
      if (inBall(x - s * 0.34, y - 0.22, z - 0.52, 0.2)) return '#ffffff';
    }
    if (z > 0.5 && Math.hypot(x * 0.8, y + 0.2) < 0.15) return '#b3312a';
    if (d < 0.72) return y < -0.2 ? '#fff0c4' : '#ffc044';
    const peak = Math.max(...PUFFER_SPIKES.map(([a, b, c]) => (x * a + y * b + z * c) / d));
    return d < 1.12 && Math.acos(Math.min(1, peak)) < (1.14 - d) * 0.42 ? '#e2791b' : null;
  },
  ink(x, y, z) {
    if (inTube(x, z, y, 0.24, 0.62, 0.98)) return '#c9a06a';
    if (inTube(x, z, y, 0.34, 0.36, 0.62)) return '#a9e4f2';
    if (!inTube(x, z, y, 0.78 - Math.max(0, y) * 0.9, -0.85, 0.36)) return null;
    if (Math.abs(y + 0.35) < 0.24 && z > 0.45) return '#fff4e6';
    return y > 0.02 ? '#a9e4f2' : '#2d1f63';
  },
  // Гранит Кристаллыч
  rock(x, y, z) {
    if (!inBall(x, y * 1.12, z * 1.05, 0.86 + 0.2 * bumps(x, y, z))) return null;
    return bumps(x * 1.7, y * 1.9, z * 1.5) > 0.25
      ? '#b3b8c4'
      : bumps(z * 2, x * 2, y * 2) > 0.35
        ? '#5f8a4a'
        : '#878c99';
  },
  crystal(x, y, z) {
    const a = Math.atan2(x, z),
      side = Math.cos(((a + 9.425) % 1.0472) - 0.5236),
      r = Math.hypot(x, z) * side;
    if (r > (y > 0.45 ? (1.12 - y) * 0.78 : y < -0.45 ? (1.12 + y) * 0.78 : 0.52)) return null;
    return sector(x, z, 6) % 2 ? '#3cc4d6' : '#9ff6f2';
  },
  lamp(x, y, z) {
    if (inRing(x, y - 0.86, z, 0.24, 0.07)) return '#8a5c34';
    if (inBox(x, y - 0.66, z, 0.6, 0.11, 0.6) || inBox(x, y + 0.82, z, 0.6, 0.13, 0.6)) return '#8a5c34';
    if (!inBox(x, y + 0.07, z, 0.5, 0.66, 0.5)) return null;
    return Math.abs(x) > 0.38 && Math.abs(z) > 0.38
      ? '#6b4526'
      : Math.hypot(x, y + 0.1) < 0.3 || Math.hypot(z, y + 0.1) < 0.3
        ? '#fff6cf'
        : '#ffb63d';
  },
  // DJ Вольт
  vinyl(x, y, z) {
    const r = Math.hypot(x, y);
    if (r > 1.05 || Math.abs(z) > 0.11 || r < 0.08) return null;
    if (r < 0.38) return sector(x, y, 4) % 2 ? '#ff5fa2' : '#ffcf3f';
    return Math.floor(r * 14) % 3 === 0 ? '#4b4f6e' : sector(x, y, 8) % 4 === 0 ? '#34384f' : '#1c1d2b';
  },
  disco(x, y, z) {
    if (inTube(x, z, y, 0.16, 0.85, 1.08)) return '#c9ced6';
    if (!inBall(x, y, z, 0.92)) return null;
    const row = Math.floor((y + 1) * 5.5),
      col = sector(x, z, 16);
    return ['#ff5fa2', '#e2e5f7', '#3fe0d0', '#8a90ff', '#ffcf3f', '#e2e5f7'][(row * 5 + col * 2) % 6];
  },
  mic(x, y, z) {
    if (inBall(x, y - 0.55, z, 0.48))
      return Math.floor((x + 2) * 9 + (y + 2) * 9) % 2 ? '#e2e5f7' : '#8f95ad';
    if (inTube(x, z, y, 0.42, 0.06, 0.2)) return '#ff5fa2';
    return inTube(x, z, y, 0.2 + (y + 1.1) * 0.14, -1.1, 0.06)
      ? Math.abs(y + 0.25) < 0.1 && z > 0
        ? '#3fe0d0'
        : '#343860'
      : null;
  },
  // Король Черепан
  bomb(x, y, z) {
    if (inBall(x - 0.36, y - 1, z, 0.16)) return '#ffd23f';
    if (inTube(x - (y - 0.75) * 1.1, z, y, 0.07, 0.75, 1.05)) return '#d3a564';
    if (inTube(x, z, y, 0.28, 0.6, 0.82)) return '#7b8494';
    if (!inBall(x, y + 0.16, z, 0.86)) return null;
    return z > 0.5 && Math.hypot(x, y + 0.1) < 0.3 ? '#e5303a' : '#34333f';
  },
  lock(x, y, z) {
    if (y > 0.12 && inRing(x, y - 0.3, z, 0.44, 0.13)) return '#d5dbe6';
    if (!inBox(x, y + 0.4, z, 0.74, 0.55, 0.4)) return null;
    return Math.abs(z) > 0.28 &&
      (Math.hypot(x, y + 0.28) < 0.17 || (Math.abs(x) < 0.08 && y > -0.7 && y < -0.28))
      ? '#3a2410'
      : Math.abs(x) > 0.6
        ? '#d99a1f'
        : '#ffcf3f';
  },
  fire(x, y, z) {
    const up = Math.max(0, y),
      flame = 0.88 - up * 0.6 + 0.16 * bumps(x, y, z),
      d = Math.hypot(x, y < 0 ? y : y * 0.35, z);
    if (d > flame) return null;
    const heat = bumps(x * 1.1 + 1, y, z * 1.1) + (y < 0 ? 0.25 : -0.3 * y);
    return heat > 0.3 ? '#fff0a8' : heat > -0.02 ? '#ffb02e' : '#f0511f';
  },
};

export const PUFFER_SPIKES = [
  [0, 1, 0],
  [0, -1, 0],
  [1, 0, 0],
  [-1, 0, 0],
  [0, 0, -1],
].concat([-1, 1].flatMap(a => [-1, 1].flatMap(b => [-1, 1].map(c => [a * 0.577, b * 0.577, c * 0.577]))));
