/** пейзажи на фоне и в меню */
import type { ThemeKey } from '../../../domain/types';
import type { SeededRandom } from '../../../domain/common/random';
import type { Theme } from './themes';
import { seededRandom } from '../../../domain/common/random';
import { clamp } from '../../../domain/common/utils';
import { game } from '../../../domain/state/state';
import { $, el } from '../../common/dom';
import { THEMES } from './themes';
import type { Brush } from '../pixi/brush';
import { paintCanvas } from '../pixi/page-canvas';

// Пиксельные пейзажи: фон игры и картинки на карточках режимов и тем.
// Каждый рисуется в маленький холст w×h, который потом растягивается без сглаживания.
export const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

export function drawSky(c: Brush, w: number, h: number, sky: string[]) {
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const v = (y / h) * (sky.length - 1),
        i = Math.floor(v),
        mix = v - i > (BAYER[(y % 4) * 4 + (x % 4)] + 0.5) / 16;
      c.fillStyle = sky[Math.min(sky.length - 1, i + (mix ? 1 : 0))];
      c.fillRect(x, y, 1, 1);
    }
}

export function disc(c: Brush, x: number, y: number, r: number) {
  for (let j = -r; j <= r; j++) {
    const half = Math.round(Math.sqrt(r * r - j * j));
    c.fillRect(Math.round(x - half), Math.round(y + j), half * 2, 1);
  }
}

// неровная линия холмов: height(x) от низа
export function hills(c: Brush, w: number, h: number, rnd: SeededRandom, base: number, step: number) {
  let y = h * base;
  for (let x = 0; x < w; x++) {
    if (rnd() < 0.35) y += rnd() < 0.5 ? step : -step;
    y = clamp(y, h * base * 0.6, h * base * 1.4);
    c.fillRect(x, Math.round(h - y), 1, h);
  }
}

type Scene = (c: Brush, w: number, h: number, t: Theme, rnd: SeededRandom) => void;
export const SCENES: Record<ThemeKey, Scene> = {
  circus(c: Brush, w: number, h: number, t: Theme, rnd: SeededRandom) {
    c.fillStyle = t.light;
    for (let i = 0; i < w / 4; i++) c.fillRect(Math.round(rnd(w)), Math.round(rnd(h * 0.5)), 1, 1);
    // колесо обозрения
    const wx = w * 0.88,
      wy = h * 0.6,
      R = h * 0.2;
    c.fillStyle = t.far;
    for (let a = 0; a < 6.28; a += 0.02)
      c.fillRect(Math.round(wx + Math.cos(a) * R), Math.round(wy + Math.sin(a) * R), 1, 1);
    for (let k = 0; k < 8; k++)
      for (let r = 0; r < R; r++)
        c.fillRect(Math.round(wx + Math.cos(k * 0.785) * r), Math.round(wy + Math.sin(k * 0.785) * r), 1, 1);
    for (let y = wy; y < h; y++)
      for (const s of [-1, 1]) c.fillRect(Math.round(wx + s * (y - wy) * 0.4), Math.round(y), 2, 1);
    c.fillStyle = t.light;
    for (let k = 0; k < 8; k++)
      c.fillRect(
        Math.round(wx + Math.cos(k * 0.785) * R) - 1,
        Math.round(wy + Math.sin(k * 0.785) * R) - 1,
        3,
        3,
      );
    c.fillStyle = t.near;
    hills(c, w, h, rnd, 0.12, 1);
    // полосатые шатры
    for (const [cx, half, top] of [
      [0.14, 0.24, 0.5],
      [0.5, 0.34, 0.36],
      [0.68, 0.16, 0.66],
    ]) {
      const X = w * cx,
        W = h * half,
        apex = h * top,
        eave = apex + (h * 0.94 - apex) * 0.42;
      for (let y = Math.round(apex); y < h * 0.94; y++) {
        const reach = y < eave ? W * ((y - apex) / (eave - apex)) ** 1.5 : W * 0.86;
        for (let x = Math.ceil(X - reach); x <= X + reach; x++) {
          const stripe = Math.floor(((x - X) / Math.max(1, reach) + 1) * 4.5) % 2;
          c.fillStyle =
            y >= eave && y < eave + 2
              ? t.accent
              : stripe
                ? y < eave
                  ? '#c8333c'
                  : '#97212b'
                : y < eave
                  ? '#f3e3cf'
                  : '#c9b4a4';
          c.fillRect(x, y, 1, 1);
        }
      }
      c.fillStyle = t.near;
      for (let y = Math.round(eave + (h * 0.94 - eave) * 0.35); y < h * 0.94; y++)
        c.fillRect(Math.round(X - (y - eave) * 0.28), y, Math.round((y - eave) * 0.56), 1);
      c.fillStyle = '#c8333c';
      c.fillRect(Math.round(X), Math.round(apex - h * 0.05), 1, Math.round(h * 0.05));
      c.fillRect(
        Math.round(X),
        Math.round(apex - h * 0.05),
        Math.max(3, Math.round(h * 0.035)),
        Math.max(2, Math.round(h * 0.02)),
      );
    }
    // гирлянды
    for (let x = 0; x < w; x++) {
      const y = h * 0.07 + Math.abs(Math.sin((x / w) * 9.4)) * h * 0.09;
      c.fillStyle = x % 5 ? t.near : ['#ff5a4f', t.light, '#5ad1ff'][(x / 5) % 3];
      c.fillRect(x, Math.round(y), x % 5 ? 1 : 2, x % 5 ? 1 : 2);
    }
  },
  island(c: Brush, w: number, h: number, t: Theme, rnd: SeededRandom) {
    c.fillStyle = t.light;
    disc(c, w * 0.62, h * 0.74, Math.round(h * 0.17));
    const sea = Math.round(h * 0.76);
    for (let y = sea; y < h; y++)
      for (let x = 0; x < w; x++) {
        const glint = Math.abs(x - w * 0.62) < h * 0.16 + (y - sea) * 0.5 && (x * 3 + y * 7) % 11 < 4;
        c.fillStyle = glint ? '#ffc46b' : (y + Math.round(Math.sin(x / 7) * 1.4)) % 5 ? '#3d2a66' : '#5a3a80';
        c.fillRect(x, y, 1, 1);
      }
    c.fillStyle = t.far;
    for (let x = 0; x < w * 0.45; x++) {
      const y = sea - Math.max(0, Math.sin((x / (w * 0.45)) * 3.14) * h * 0.13);
      c.fillRect(Math.round(w * 0.5 + x), Math.round(y), 1, Math.round(sea - y));
    }
    // берег и пальмы
    c.fillStyle = t.near;
    hills(c, w, h, rnd, 0.09, 1);
    for (let k = 0; k < Math.max(4, w / 34); k++) {
      const x0 = rnd() < 0.5 ? rnd(0, w * 0.34) : rnd(w * 0.72, w),
        tall = h * rnd(0.26, 0.56),
        lean = rnd(-0.35, 0.35);
      let x = x0;
      for (let i = 0; i < tall; i++) {
        x = x0 + lean * i * (i / tall);
        c.fillRect(Math.round(x), Math.round(h * 0.95 - i), Math.max(1, Math.round(h * 0.014)) + 1, 1);
      }
      for (let a = 0; a < 7; a++) {
        const side = Math.cos((a / 6) * 3.14),
          reach = h * 0.13;
        for (let i = 0; i < reach; i++) {
          const drop = (i / reach) ** 2 * h * 0.09 - Math.sin((a / 6) * 3.14) * i * 0.55;
          c.fillRect(Math.round(x + side * i), Math.round(h * 0.95 - tall + drop), 1, i % 3 ? 2 : 4);
        }
      }
    }
  },
  // башня из фигур: чем выше, тем меньше горит окон
  tower(c: Brush, w: number, h: number, t: Theme, rnd: SeededRandom) {
    c.fillStyle = t.light;
    for (let i = 0; i < w / 5; i++) c.fillRect(Math.round(rnd(w)), Math.round(rnd(h * 0.6)), 1, 1);
    disc(c, w * 0.82, h * 0.2, Math.round(h * 0.07));
    c.fillStyle = t.far;
    hills(c, w, h, rnd, 0.2, 1);
    c.fillStyle = t.near;
    hills(c, w, h, rnd, 0.1, 1);
    const colors = ['#2c6f86', '#9c7a2c', '#6a4a9a', '#3d7d3f', '#97404a', '#34539a', '#985f2e'];
    for (const [cx, k] of [
      [0.13, 1],
      [0.87, 0.72],
    ]) {
      const s = Math.max(2, Math.round(h * 0.035 * k)),
        rows = Math.round((h * 0.8 * k) / s);
      for (let j = 0; j < rows; j++) {
        const half = Math.round(4.5 - (j / rows) * 2.4);
        for (let i = -half; i <= half; i++) {
          if (rnd() < 0.05) continue;
          const x = Math.round(w * cx + i * s),
            y = Math.round(h * 0.95 - (j + 1) * s);
          c.fillStyle = colors[(Math.floor((i + 9) / 2) + Math.floor(j / 2) * 3) % 7];
          c.fillRect(x, y, s, s);
          c.fillStyle = '#ffffff30';
          c.fillRect(x, y, s, 1);
          c.fillStyle = '#00000050';
          c.fillRect(x, y + s - 1, s, 1);
          if (rnd() < 0.16) {
            c.fillStyle = t.light;
            c.fillRect(x + (s >> 2), y + (s >> 2), Math.max(1, s >> 1), Math.max(1, s >> 1));
          }
        }
      }
    }
  },
  // заснеженные вершины, флаг на самой высокой
  peak(c: Brush, w: number, h: number, t: Theme, rnd: SeededRandom) {
    c.fillStyle = t.light;
    for (let i = 0; i < w / 5; i++) c.fillRect(Math.round(rnd(w)), Math.round(rnd(h * 0.45)), 1, 1);
    const mountain = (cx: number, top: number, slope: number, rock: string, snow: string) => {
      let left = 0,
        right = 0;
      const X = w * cx;
      for (let y = Math.round(h * top); y < h; y++) {
        left += slope * rnd(0.5, 1.5);
        right += slope * rnd(0.5, 1.5);
        c.fillStyle = rock;
        c.fillRect(Math.round(X - left), y, Math.round(left + right), 1);
        const depth = y - h * top,
          cap = h * 0.17 + rnd(h * 0.03);
        if (depth > cap) continue;
        // снег лежит на освещённом склоне и спускается языками
        c.fillStyle = snow;
        c.fillRect(
          Math.round(X - left),
          y,
          Math.round((left + right) * (1 - (depth / cap) * rnd(0.3, 0.7))),
          1,
        );
      }
    };
    for (const [cx, top] of [
      [0.06, 0.5],
      [0.3, 0.42],
      [0.92, 0.46],
    ])
      mountain(cx, top, 0.9, t.far, '#b9b8e0');
    mountain(0.68, 0.26, 0.85, '#2c2f62', '#f4f4ff');
    c.fillStyle = '#d9323a';
    const x = Math.round(w * 0.68),
      y = Math.round(h * 0.26),
      s = Math.max(1, Math.round(h * 0.012));
    c.fillRect(x, y - s * 7, s * 5, s * 3);
    c.fillStyle = t.light;
    c.fillRect(x - s, y - s * 7, s, s * 8);
    c.fillStyle = t.near;
    hills(c, w, h, rnd, 0.14, 1);
    for (let k = 0; k < w / 7; k++) {
      const X = Math.round(rnd(w)),
        tall = Math.round(h * rnd(0.07, 0.15));
      for (let j = 0; j < tall; j++) {
        const half = Math.round((j / tall) * h * 0.028) - (j % 4 === 0 ? 1 : 0);
        if (half >= 0) c.fillRect(X - half, Math.round(h * 0.9) - tall + j, half * 2 + 1, 1);
      }
    }
  },
  city(c: Brush, w: number, h: number, t: Theme, rnd: SeededRandom) {
    c.fillStyle = t.light;
    disc(c, w * 0.72, h * 0.62, Math.round(h * 0.16));
    for (const [color, min, max, lit] of [
      [t.far, 0.2, 0.42, 0],
      [t.near, 0.12, 0.34, 0.3],
    ] as const) {
      for (let x = -2; x < w;) {
        const bw = Math.round(rnd(h * 0.07, h * 0.15)) + 3,
          bh = Math.round(h * rnd(min, max));
        c.fillStyle = color;
        c.fillRect(x, h - bh, bw, bh);
        if (rnd() < 0.3) c.fillRect(x + (bw >> 1), h - bh - 4, 1, 4);
        c.fillStyle = t.light;
        if (lit)
          for (let j = h - bh + 2; j < h - 1; j += 3)
            for (let i = x + 1; i < x + bw - 1; i += 2) if (rnd() < lit) c.fillRect(i, j, 1, 1);
        x += bw + (rnd() < 0.3 ? 1 : 0);
      }
    }
  },
  jungle(c: Brush, w: number, h: number, t: Theme, rnd: SeededRandom) {
    c.fillStyle = t.light;
    disc(c, w * 0.1, h * 0.36, Math.round(h * 0.1));
    // три ряда деревьев, ближние крупнее и темнее
    for (const [color, base, size, tall] of [
      ['#2b7048', 0.3, 0.035, 0.24],
      [t.far, 0.2, 0.05, 0.24],
      [t.near, 0.09, 0.065, 0.24],
    ] as const) {
      c.fillStyle = color;
      hills(c, w, h, rnd, base, 1);
      for (let x = rnd(6); x < w + 6; x += rnd(h * size * 1.2, h * size * 3.6)) {
        const top = h - h * (base + tall * rnd(0.25, 1)),
          r = Math.max(2, Math.round(h * size * rnd(0.7, 1.1)));
        c.fillRect(Math.round(x), Math.round(top), Math.max(1, Math.round(h * size * 0.22)), h);
        disc(c, x, top, r);
        disc(c, x - r, top + r * 0.7, Math.round(r * 0.7));
        disc(c, x + r, top + r * 0.6, Math.round(r * 0.75));
      }
    }
    // лианы сверху
    for (let x = 1; x < w; x += rnd(3, 11)) {
      const len = h * rnd(0.03, 0.2);
      c.fillRect(Math.round(x), 0, 1, len);
      for (let y = 3; y < len; y += 4) c.fillRect(Math.round(x) + (rnd() < 0.5 ? -1 : 1), y, 1, 1);
    }
  },
  ocean(c: Brush, w: number, h: number, t: Theme, rnd: SeededRandom) {
    c.fillStyle = t.light;
    c.globalAlpha = 0.1;
    for (let i = 0; i < 5; i++) {
      const x0 = w * rnd(-0.1, 1),
        bw = rnd(3, h * 0.09);
      for (let y = 0; y < h * 0.75; y++) c.fillRect(Math.round(x0 + y * 0.45), y, bw, 1);
    }
    c.globalAlpha = 1;
    c.fillStyle = t.far;
    hills(c, w, h, rnd, 0.24, 1);
    c.fillStyle = t.near;
    hills(c, w, h, rnd, 0.12, 1);
    // кораллы и водоросли
    for (let x = 2; x < w; x += rnd(4, 13)) {
      const kind = rnd(),
        height = Math.round(h * rnd(0.08, 0.24));
      c.fillStyle = kind < 0.35 ? t.accent : t.near;
      for (let y = 0; y < height; y++) {
        const sway = kind < 0.35 ? 0 : Math.round(Math.sin(y / 3 + x));
        c.fillRect(Math.round(x) + sway, h - y - Math.round(h * 0.06), 1, 1);
        if (kind < 0.35 && y % 4 === 2)
          c.fillRect(Math.round(x) + (y % 8 < 4 ? -2 : 1), h - y - Math.round(h * 0.06), 2, 1);
      }
    }
    // рыбы и пузыри
    for (let i = 0; i < w / 22; i++) {
      const x = Math.round(rnd(w)),
        y = Math.round(h * rnd(0.15, 0.65));
      c.fillStyle = rnd() < 0.5 ? t.accent : t.light;
      c.fillRect(x, y, 4, 2);
      c.fillRect(x + 4, y - 1, 1, 4);
    }
    c.fillStyle = t.light;
    for (let i = 0; i < w / 6; i++) c.fillRect(Math.round(rnd(w)), Math.round(rnd(h * 0.8)), 1, 1);
  },
  cave(c: Brush, w: number, h: number, t: Theme, rnd: SeededRandom) {
    // руда в стене
    for (let i = 0; i < w / 5; i++) {
      const x = Math.round(rnd(w)),
        y = Math.round(h * rnd(0.12, 0.9));
      c.fillStyle = rnd() < 0.3 ? ['#53e0d6', '#ffd23f', '#d9323a'][Math.floor(rnd(3))] : t.far;
      c.fillRect(x, y, 2, 1);
      c.fillRect(x + 1, y + 1, 2, 1);
      if (rnd() < 0.5) c.fillRect(x - 1, y + 2, 1, 1);
    }
    // свет факелов
    for (const place of [0.12, 0.5, 0.88]) {
      const x = Math.round(w * place),
        y = Math.round(h * 0.42);
      c.fillStyle = t.light;
      for (const [r, a] of [
        [0.2, 0.07],
        [0.13, 0.1],
        [0.07, 0.16],
      ]) {
        c.globalAlpha = a;
        disc(c, x, y, Math.round(h * r));
      }
      c.globalAlpha = 1;
      c.fillStyle = '#8a5c34';
      c.fillRect(x, y, 1, 5);
      c.fillStyle = t.light;
      c.fillRect(x - 1, y - 2, 3, 2);
      c.fillStyle = '#fff3c4';
      c.fillRect(x, y - 2, 1, 1);
    }
    // сталактиты и сталагмиты
    c.fillStyle = t.near;
    for (const up of [true, false])
      for (let x = 0; x < w; x += rnd(3, 9)) {
        const size = h * rnd(0.05, up ? 0.26 : 0.2),
          half = rnd(2, 5);
        for (let y = 0; y < size; y++) {
          const k = Math.round(half * (1 - y / size)) + (y < 3 ? 3 : 0);
          c.fillRect(Math.round(x) - k, up ? y : h - 1 - y, k * 2 + 1, 1);
        }
      }
  },
  castle(c: Brush, w: number, h: number, t: Theme, rnd: SeededRandom) {
    c.fillStyle = t.far;
    for (let x = 0; x < w; x += rnd(h * 0.12, h * 0.3)) {
      const size = h * rnd(0.3, 0.58);
      for (let y = 0; y < size; y++)
        c.fillRect(Math.round(x - (size - y) * 0.45), Math.round(h - y), Math.round((size - y) * 0.9), 1);
    }
    c.fillStyle = t.near;
    const wall = Math.round(h * 0.2);
    c.fillRect(0, h - wall, w, wall);
    for (let x = 0; x < w; x += 4) c.fillRect(x, h - wall - 2, 2, 2);
    for (let x = rnd(4, 12); x < w; x += rnd(h * 0.18, h * 0.36)) {
      const tw = Math.round(rnd(5, h * 0.09 + 5)),
        th = Math.round(h * rnd(0.3, 0.54)),
        X = Math.round(x);
      c.fillStyle = t.near;
      c.fillRect(X, h - th, tw, th);
      c.fillRect(X - 1, h - th, tw + 2, 3);
      for (let i = -1; i < tw + 1; i += 3) c.fillRect(X + i, h - th - 2, 2, 2);
      c.fillStyle = t.light;
      for (let y = h - th + 6; y < h - 6; y += 9) c.fillRect(X + (tw >> 1), y, 1, 3);
    }
    // лава у подножия и искры
    for (let x = 0; x < w; x++) {
      const y = Math.round(h * 0.95 + Math.sin(x / 5) * 1.2);
      c.fillStyle = '#d2431f';
      c.fillRect(x, y, 1, h);
      c.fillStyle = t.light;
      c.fillRect(x, y, 1, 1);
    }
    for (let i = 0; i < w / 5; i++) c.fillRect(Math.round(rnd(w)), Math.round(h * rnd(0.2, 0.95)), 1, 1);
  },
  club(c: Brush, w: number, h: number, t: Theme, rnd: SeededRandom) {
    // лучи прожекторов
    for (let i = 0; i < 6; i++) {
      const x0 = w * rnd(),
        lean = rnd(-0.6, 0.6);
      c.fillStyle = i % 2 ? t.light : t.accent;
      c.globalAlpha = 0.09;
      for (let y = 0; y < h; y++)
        c.fillRect(Math.round(x0 + lean * y - y * 0.07), y, Math.round(1 + y * 0.14), 1);
    }
    c.globalAlpha = 1;
    // эквалайзер
    for (let x = 1, k = 0; x < w; x += 5, k++) {
      const n = Math.round(
        ((Math.sin(k * 0.7) + Math.sin(k * 0.31 + 2) + 2.4) / 4.4) * h * 0.13 * rnd(0.6, 1.2),
      );
      for (let j = 0; j < n; j++) {
        c.fillStyle = j > n - 2 ? t.light : j > n * 0.6 ? t.accent : t.far;
        c.fillRect(x, h - 3 - j * 3, 4, 2);
      }
    }
  },
  // окна редактора со строками кода: слева два поменьше, справа большое, внизу терминал
  editor(c: Brush, w: number, h: number, t: Theme, rnd: SeededRandom) {
    const words = [t.light, t.accent, '#ffb86b', '#e58fd0', '#b9c6da'];
    const codeWindow = (left: number, top: number, wide: number, tall: number) => {
      const x = Math.round(w * left),
        y = Math.round(h * top),
        W = Math.round(w * wide),
        H = Math.round(h * tall);
      c.fillStyle = t.far;
      c.fillRect(x - 1, y - 1, W + 2, H + 2);
      c.fillStyle = t.near;
      c.fillRect(x, y + 4, W, H - 4);
      ['#ff6b5e', '#ffcf4a', '#6fdc7a'].forEach((color, i) => {
        c.fillStyle = color;
        c.fillRect(x + 2 + i * 3, y + 1, 2, 2);
      });
      // отступ растёт и уменьшается на шаг, как у вложенных блоков
      let indent = 0;
      for (let row = y + 7; row < y + H - 2; row += 3) {
        c.fillStyle = t.far;
        c.fillRect(x + 2, row, 2, 1);
        if (rnd() < 0.12) continue;
        let at = x + 6 + indent * 3;
        const end = at + (x + W - 3 - at) * rnd(0.3, 1);
        while (at < end - 2) {
          const word = Math.min(Math.round(rnd(2, 9)), Math.round(end - at));
          c.fillStyle = words[Math.floor(rnd(words.length))];
          c.fillRect(at, row, word, 1);
          at += word + 1;
        }
        indent = clamp(indent + Math.round(rnd(-1.4, 1.4)), 0, 3);
      }
    };
    codeWindow(0.05, 0.12, 0.3, 0.42);
    codeWindow(0.12, 0.44, 0.26, 0.34);
    codeWindow(0.46, 0.18, 0.48, 0.58);
    // терминал: приглашение и курсор
    const top = Math.round(h * 0.86),
      s = Math.max(1, Math.round(h * 0.014)),
      y = h - 6 * s;
    c.fillStyle = t.near;
    c.fillRect(0, top, w, h);
    c.fillStyle = t.far;
    c.fillRect(0, top - 1, w, 1);
    c.fillStyle = t.accent;
    for (const [i, j] of [0, 1, 2, 1, 0].entries()) c.fillRect((3 + j) * s, y + i * s, s, s);
    c.fillRect(8 * s, y, 3 * s, 5 * s);
  },
  // арена это тот же клуб в своих цветах
  arena: (c, w, h, t, rnd) => SCENES.club(c, w, h, t, rnd),
};

function paintScene(w: number, h: number, themeKey: ThemeKey) {
  const canvas = el('canvas');
  canvas.width = w;
  canvas.height = h;
  const c = canvas.getContext('2d')!,
    theme = THEMES[themeKey];
  drawSky(c, w, h, theme.sky);
  SCENES[themeKey](c, w, h, theme, seededRandom(20261 + themeKey.length * 97));
  return canvas;
}

// Пейзаж не меняется, поэтому каждый рисуем один раз на размер и дальше копируем.
const SIZES_KEPT = 2; // карточка и вся страница; размер окна сменился: старый не нужен
const painted = new Map<string, Map<ThemeKey, HTMLCanvasElement>>();

function sceneOf(w: number, h: number, themeKey: ThemeKey) {
  const size = `${w}×${h}`;
  const scenes = painted.get(size) ?? new Map<ThemeKey, HTMLCanvasElement>();
  // последний использованный размер в конец, самый старый забываем
  painted.delete(size);
  painted.set(size, scenes);
  if (painted.size > SIZES_KEPT) painted.delete(painted.keys().next().value!);
  if (!scenes.has(themeKey)) scenes.set(themeKey, paintScene(w, h, themeKey));
  return scenes.get(themeKey)!;
}

// неподвижная картинка на карточке
export function drawScene(canvas: HTMLCanvasElement, w: number, h: number, themeKey: ThemeKey) {
  canvas.width = w;
  canvas.height = h;
  canvas.getContext('2d')!.drawImage(sceneOf(w, h, themeKey), 0, 0);
}

// фон страницы: один «пиксель» пейзажа это 4–6 пикселей экрана
export function drawBackground() {
  const px = clamp(Math.round(innerHeight / 170), 4, 6),
    canvas = $<HTMLCanvasElement>('scene'),
    [width, height] = [Math.ceil(innerWidth / px), Math.ceil(innerHeight / px)];
  if (canvas.width !== width || canvas.height !== height) Object.assign(canvas, { width, height });
  paintCanvas(canvas, c => c.drawImage(sceneOf(width, height, game.theme), 0, 0));
}
