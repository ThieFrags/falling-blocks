/** спрайты боссов */
import type { BossKey } from '../../../domain/types';
import type { PixelPainter } from './pixels';
import { pixelPainter } from './pixels';
import { el } from '../../common/dom';
import type { Brush } from '../pixi/brush';
import { paintCanvas } from '../pixi/page-canvas';

// Боссы 56 на 50 пикселей. t: фаза покачивания, blink: моргает, rage: разозлился.
export const BOSS_W = 56,
  BOSS_H = 50;

type BossPainter = (p: PixelPainter, t: number, blink: boolean, rage: boolean) => void;
export const BOSS_PAINTERS: Record<BossKey, BossPainter> = {
  clown(p: PixelPainter, t: number, blink: boolean, rage: boolean) {
    const s = Math.sin(t) * 2.4,
      sway = Math.cos(t) * 1.6,
      y = (v: number) => v + s,
      x = (v: number) => v + sway;
    // крышка, пружина и сама табакерка
    p.poly(
      [
        [12, 38],
        [4, 27],
        [8, 25],
        [17, 37],
      ],
      '#8e1c24',
    );
    p.line(6, 27, 14, 37, '#ffd23f');
    for (let k = 0; k < 6; k++) {
      const yy = 38 - (k * (38 - y(31))) / 5;
      p.rect(23 + sway * (k / 5), yy, 33 + sway * (k / 5), yy, k % 2 ? '#8f96a8' : '#e2e6ee');
    }
    p.rect(12, 38, 44, 49, '#c8333c');
    p.rect(38, 38, 44, 49, '#97212b');
    p.rect(12, 38, 44, 39, '#ffd23f');
    p.rect(12, 48, 44, 49, '#d99a1f');
    p.poly(
      [
        [25, 41],
        [27, 44],
        [31, 44],
        [28, 46],
        [29, 48],
        [25, 47],
        [21, 48],
        [22, 46],
        [19, 44],
        [23, 44],
      ].map(([a, b]) => [a + 2, b - 0.5]),
      '#ffd23f',
    );
    // руки на пружинках
    for (const side of [-1, 1]) {
      const hx = x(28 + side * 22),
        hy = 31 - s * 1.2;
      for (let k = 0; k < 6; k++)
        p.dot(x(28 + side * (11 + k * 1.8)), y(31) + (hy - y(31)) * (k / 6) + (k % 2 ? 1 : -1), '#c9ced6');
      p.oval(hx, hy, 3.6, 3.4, '#ffffff');
      for (const k of [-2, 0, 2]) p.rect(hx + k, hy - 5, hx + k, hy - 3, '#ffffff');
      p.dot(hx - side, hy + 1, '#c4c8d6');
    }
    // воротник
    p.oval(x(28), y(31), 12, 3, '#2fb8b0');
    for (let k = -10; k <= 10; k += 4) p.oval(x(28 + k), y(33), 1.6, 1.4, k % 8 ? '#fff4e6' : '#7de8e0');
    // волосы
    for (const side of [-1, 1]) {
      p.oval(x(28 + side * 14), y(18), 5.5, 6, '#7a3fc0');
      p.oval(x(28 + side * 16), y(12), 4, 4, '#8f55d8');
      p.oval(x(28 + side * 12), y(11), 4, 3.5, '#a56bf0');
      p.oval(x(28 + side * 16), y(23), 3.5, 3, '#64309e');
    }
    p.ball(x(28), y(20), 12, 11, '#fdf0e8', '#d8bfc4', '#ffffff');
    // шляпа
    p.poly(
      [
        [23, 9],
        [33, 9],
        [31, 1],
        [25, 1],
      ].map(([a, b]) => [x(a) + 1, y(b)]),
      '#ffd23f',
    );
    p.rect(x(25), y(5), x(33), y(6), '#e5303a');
    p.rect(x(20), y(9), x(38), y(10), '#d99a1f');
    p.oval(x(29), y(0), 1.6, 1.4, '#e5303a');
    // глаза с ромбами
    for (const side of [-1, 1]) {
      const ex = x(28 + side * 5.5);
      p.poly(
        [
          [ex, y(11)],
          [ex + 2.5, y(18)],
          [ex, y(25)],
          [ex - 2.5, y(18)],
        ],
        '#2f7fe0',
      );
      p.oval(ex, y(18), 3, 3, blink ? '#fdf0e8' : rage ? '#ffd0c8' : '#fff9d0');
      if (blink) p.rect(ex - 3, y(18), ex + 3, y(18), '#5a2a50');
      else p.rect(ex - side * 1, y(18), ex - side * 1 + 1, y(19.5), rage ? '#e5101c' : '#1b1b22');
      p.line(ex + side * 4, y(13), ex - side * 3, y(16), '#5a2a50');
    }
    // ухмылка от уха до уха
    p.poly(
      [
        [17, 22],
        [21, 25],
        [35, 25],
        [39, 22],
        [36, 29],
        [32, 31],
        [24, 31],
        [20, 29],
      ].map(([a, b]) => [x(a), y(b)]),
      '#d3202c',
    );
    p.poly(
      [
        [20, 25],
        [36, 25],
        [33, 29],
        [23, 29],
      ].map(([a, b]) => [x(a), y(b)]),
      '#3a0a14',
    );
    for (let k = 21; k <= 33; k += 3)
      p.poly(
        [
          [k, 25],
          [k + 2, 25],
          [k + 1, 27],
        ].map(([a, b]) => [x(a), y(b)]),
        '#fffdf0',
      );
    for (let k = 23; k <= 31; k += 3) p.dot(x(k + 0.5), y(29), '#fffdf0');
    p.ball(x(28), y(22), 2.6, 2.6, '#e5303a', '#a3141f', '#ff9a9a');
  },
  tree(p: PixelPainter, t: number, blink: boolean, rage: boolean) {
    const w = Math.round(Math.sin(t) * 1.5);
    p.poly(
      [
        [14, 48],
        [18, 22],
        [38, 22],
        [42, 48],
      ],
      '#7a4a2a',
    );
    p.poly(
      [
        [34, 22],
        [38, 22],
        [42, 48],
        [36, 48],
      ],
      '#5a3319',
    );
    p.poly(
      [
        [10, 49],
        [16, 42],
        [20, 49],
      ],
      '#7a4a2a',
    );
    p.poly(
      [
        [36, 49],
        [41, 42],
        [46, 49],
      ],
      '#5a3319',
    );
    p.poly(
      [
        [18, 30],
        [6, 24 + w],
        [4, 27 + w],
        [17, 35],
      ],
      '#7a4a2a',
    );
    p.poly(
      [
        [38, 30],
        [50, 24 - w],
        [52, 27 - w],
        [39, 35],
      ],
      '#5a3319',
    );
    p.oval(5, 23 + w, 4, 3, '#4fa63f');
    p.oval(51, 23 - w, 4, 3, '#3b8433');
    for (const [x, y, r, color] of [
      [14, 15, 9, '#2f7a35'],
      [42, 15, 9, '#2b6d31'],
      [28, 11, 13, '#3f9a41'],
      [20, 9, 7, '#55b84b'],
      [35, 8, 6, '#4fae47'],
    ] as const)
      p.oval(x, y + (x === 28 ? 0 : w * 0.4), r, r * 0.8, color);
    for (const [x, y] of [
      [12, 14],
      [24, 6],
      [38, 12],
      [44, 17],
    ])
      p.rect(x, y, x + 1, y + 1, '#8fe06a');
    for (const [x, s] of [
      [22, 1],
      [34, -1],
    ]) {
      p.oval(x, 29, 4, 4, '#23120a');
      if (!blink) {
        p.oval(x, 30, 2, 2, rage ? '#ff3b1f' : '#ffd23f');
        p.dot(x, 30, '#ffffff');
      }
      p.poly(
        [
          [x - 5 * s, 23],
          [x + 5 * s, 26],
          [x + 5 * s, 29],
          [x - 5 * s, 25],
        ],
        '#4a2914',
      );
    }
    p.poly(
      [
        [19, 37],
        [37, 37],
        [34, 44],
        [22, 44],
      ],
      '#23120a',
    );
    for (const x of [21, 26, 31])
      p.poly(
        [
          [x, 37],
          [x + 4, 37],
          [x + 2, 40],
        ],
        '#f3e7c4',
      );
    for (const x of [24, 29])
      p.poly(
        [
          [x, 44],
          [x + 4, 44],
          [x + 2, 41],
        ],
        '#f3e7c4',
      );
  },
  monkey(p: PixelPainter, t: number, blink: boolean, rage: boolean) {
    const w = Math.round(Math.sin(t) * 1.6),
      fur = rage ? '#8f3f22' : '#8a5a33',
      dark = '#5f3a1e',
      skin = '#f0c08a';
    // хвост крючком
    p.arc(47, 36, 7, 0, 250, 3, dark);
    // тело и ноги
    p.ball(28, 41, 12, 9, fur, dark, '#a87546');
    p.oval(28, 43, 7, 6, skin);
    for (const s of [-1, 1]) {
      p.oval(28 + s * 11, 47, 5, 2.6, dark);
      p.oval(28 + s * 13, 48, 3, 1.4, skin);
    }
    // руки: одна чешет голову, вторая машет
    p.line(17, 37, 8, 30 + w, fur);
    p.line(17, 38, 8, 31 + w, fur);
    p.line(18, 39, 9, 33 + w, dark);
    p.oval(7, 28 + w, 3.4, 3.4, skin);
    p.line(39, 37, 48, 26 - w, fur);
    p.line(39, 38, 49, 27 - w, fur);
    p.line(38, 39, 49, 29 - w, dark);
    p.oval(49, 23 - w, 3.4, 3.4, skin);
    // уши, голова, хохолок
    for (const s of [-1, 1]) {
      p.oval(28 + s * 15, 19, 5, 5.4, fur);
      p.oval(28 + s * 15, 19, 3, 3.4, skin);
    }
    p.ball(28, 18, 14, 13, fur, dark, '#a87546');
    p.poly(
      [
        [24, 6],
        [27, 1],
        [28, 5],
        [31, 0],
        [32, 6],
      ],
      dark,
    );
    // морда сердечком и губы
    p.oval(22, 17, 6.5, 6, skin);
    p.oval(34, 17, 6.5, 6, skin);
    p.oval(28, 25, 10, 6.4, skin);
    for (const s of [-1, 1]) {
      const x = 28 + s * 6;
      p.oval(x, 16, 3.4, blink ? 0.5 : 3.8, blink ? dark : '#ffffff');
      if (!blink) p.oval(x - s, 17, 1.4, 1.6, rage ? '#e5101c' : '#1b1b22');
      if (rage) p.line(x + s * 4, 10, x - s * 3, 13, '#3a1f10');
      else p.line(x - 3, 10, x + 3, 9, dark);
    }
    p.dot(26, 21, dark);
    p.dot(30, 21, dark);
    p.oval(28, 27, 7.5, 3.2 + Math.abs(Math.sin(t)) * 0.9, '#7d2030');
    p.rect(22, 25, 34, 25, '#fffdf0');
    p.rect(24, 29, 32, 29, '#fffdf0');
    p.oval(28, 28, 2.6, 1, '#e8687a');
  },
  octopus(p: PixelPainter, t: number, blink: boolean, rage: boolean) {
    for (let i = 0; i < 6; i++)
      for (let k = 0; k < 15; k++) {
        const x = 11 + i * 7 + Math.sin(t + i * 1.1 + k * 0.33) * k * 0.24 + (i - 2.5) * k * 0.18,
          y = 32 + k * 1.15,
          r = 3.4 - k * 0.16;
        p.oval(x, y, r, r, i % 2 ? '#c8486a' : '#e35f7d');
        if (k % 3 === 1) p.dot(x, y, '#ffc2c9');
      }
    p.ball(28, 25, 17, 14, rage ? '#f0483f' : '#e35f7d', '#b83c5e', '#f7909f');
    p.oval(21, 27, 5, 5, '#ffffff');
    if (blink) p.rect(16, 24, 26, 28, '#c8486a');
    else {
      p.oval(22, 28, 2, 3, rage ? '#c00a14' : '#1b1b22');
      p.dot(21, 26, '#ffffff');
    }
    p.oval(35, 27, 5, 5, '#1b1b22');
    p.poly(
      [
        [17, 17],
        [19, 16],
        [42, 25],
        [41, 27],
      ],
      '#1b1b22',
    );
    p.rect(23, 35, 33, 35, '#7d2040');
    p.dot(23, 34, '#7d2040');
    p.rect(33, 36, 34, 36, '#7d2040');
    p.poly(
      [
        [12, 14],
        [44, 14],
        [41, 17],
        [15, 17],
      ],
      '#14233f',
    );
    p.poly(
      [
        [12, 13],
        [9, 6],
        [20, 3],
        [36, 3],
        [47, 6],
        [44, 13],
      ],
      '#f4f4f0',
    );
    p.rect(12, 11, 44, 14, '#24477c');
    p.rect(27, 4, 28, 10, '#ffd23f');
    p.rect(25, 6, 30, 6, '#ffd23f');
    p.rect(24, 8, 24, 9, '#ffd23f');
    p.rect(31, 8, 31, 9, '#ffd23f');
    p.rect(25, 10, 30, 10, '#ffd23f');
  },
  golem(p: PixelPainter, t: number, blink: boolean, rage: boolean) {
    const w = Math.round(Math.sin(t) * 1.5),
      glow = rage ? '#ff5a3c' : '#53e0d6';
    for (const [x, y, h] of [
      [16, 14, 10],
      [21, 8, 13],
      [35, 8, 13],
      [40, 14, 10],
    ]) {
      p.poly(
        [
          [x - 3, y + h],
          [x - 1, y],
          [x + 1, y],
          [x + 4, y + h],
        ],
        '#35b9c9',
      );
      p.poly(
        [
          [x - 3, y + h],
          [x - 1, y],
          [x, y + h],
        ],
        '#8ff3ee',
      );
    }
    p.poly(
      [
        [14, 22],
        [20, 18],
        [36, 18],
        [42, 22],
        [43, 42],
        [37, 47],
        [19, 47],
        [13, 42],
      ],
      '#7c7f8c',
    );
    p.poly(
      [
        [36, 18],
        [42, 22],
        [43, 42],
        [37, 47],
        [35, 40],
      ],
      '#5b5e6b',
    );
    p.poly(
      [
        [16, 22],
        [21, 19],
        [33, 19],
        [30, 23],
      ],
      '#a2a5b2',
    );
    for (const s of [-1, 1]) {
      const x = 28 + s * 20,
        d = w * s;
      p.poly(
        [
          [x - 6, 27 + d],
          [x + 4, 26 + d],
          [x + 6, 34 + d],
          [x + 5, 43 + d],
          [x - 4, 44 + d],
          [x - 6, 37 + d],
        ],
        s > 0 ? '#6d707d' : '#8a8d9a',
      );
      for (const k of [-3, 0, 3]) p.rect(x + k, 40 + d, x + k, 43 + d, '#454753');
    }
    for (const x of [21, 35]) {
      p.rect(x - 4, 25, x + 4, 31, '#26272f');
      if (blink) continue;
      p.rect(x - 2, 27, x + 2, 30, glow);
      p.rect(x - 2, 27, x - 1, 28, '#ffffff');
    }
    p.poly(
      [
        [15, 22],
        [26, 25],
        [26, 27],
        [15, 25],
      ],
      '#4c4e5a',
    );
    p.poly(
      [
        [41, 22],
        [30, 25],
        [30, 27],
        [41, 25],
      ],
      '#454753',
    );
    p.rect(20, 36, 36, 41, '#26272f');
    for (const x of [21, 25, 29, 33]) p.rect(x, 36, x + 2, 38, '#c9ced6');
    for (const x of [23, 27, 31]) p.rect(x, 40, x + 2, 41, '#c9ced6');
    p.line(17, 31, 19, 34, '#454753');
    p.line(19, 34, 17, 37, '#454753');
    p.poly(
      [
        [26, 45],
        [28, 42],
        [31, 46],
      ],
      glow,
    );
  },
  robot(p: PixelPainter, t: number, blink: boolean, rage: boolean) {
    const beat = Math.abs(Math.sin(t * 2)),
      k = Math.round(beat * 2),
      face = rage ? '#ff4a3c' : '#3fe0d0';
    p.rect(8, 36, 48, 48, '#2b2f55');
    p.rect(8, 36, 48, 37, '#4a50a0');
    for (const x of [17, 39]) {
      p.oval(x, 43, 6, 5, '#111320');
      p.oval(x, 43, 3 + beat, 2.5 + beat, '#ff5fa2');
      p.oval(x, 43, 1, 1, '#ffffff');
    }
    p.rect(24, 40, 32, 41, face);
    p.rect(26 + k, 43, 27 + k, 46, '#ffcf3f');
    p.rect(30 - k, 43, 31 - k, 46, '#ffcf3f');
    for (const s of [-1, 1]) {
      const x = 28 + s * 15;
      p.poly(
        [
          [x, 28],
          [x + s * 7, 26 - k * s],
          [x + s * 9, 33 - k * s],
          [x + s * 6, 37],
          [x + s * 4, 33],
        ],
        '#8a90b8',
      );
    }
    p.rect(25, 29, 31, 35, '#6b719c');
    p.rect(14, 9, 42, 30, '#b9bedd');
    p.rect(14, 27, 42, 30, '#8a90b8');
    p.rect(14, 9, 42, 10, '#e2e5f7');
    p.rect(17, 13, 39, 26, '#0d1020');
    if (blink) {
      p.rect(20, 17, 25, 17, face);
      p.rect(31, 17, 36, 17, face);
    } else
      for (const x of [20, 31])
        p.poly(
          rage
            ? [
                [x, 15],
                [x + 5, 18],
                [x, 19],
              ].map(([a, b]) => (x === 31 ? [2 * x + 5 - a, b] : [a, b]))
            : [
                [x, 19],
                [x + 3, 15],
                [x + 5, 19],
              ],
          face,
        );
    for (let i = 0; i < 9; i++)
      p.rect(
        19 + i * 2,
        24 - Math.round(2 * Math.abs(Math.sin(t * 2 + i * 0.9))),
        19 + i * 2,
        24,
        i % 2 ? '#ff5fa2' : '#ffcf3f',
      );
    p.arc(28, 17, 17, 180, 360, 3, '#ff5fa2');
    for (const x of [12, 44]) {
      p.rect(x - 3, 14, x + 3, 25, '#ff5fa2');
      p.rect(x - 3, 14, x - 2, 25, '#ffa3ca');
    }
  },
  king(p: PixelPainter, t: number, blink: boolean, rage: boolean) {
    const w = Math.round(Math.sin(t) * 1.5);
    p.poly(
      [
        [5, 49],
        [12, 36],
        [44, 36],
        [51, 49],
      ],
      '#a51f2c',
    );
    p.poly(
      [
        [33, 36],
        [44, 36],
        [51, 49],
        [38, 49],
      ],
      '#7a1420',
    );
    for (let x = 10; x < 48; x += 4) p.oval(x, 38, 3, 2, '#f4efe2');
    for (const x of [12, 20, 28, 36, 44]) p.rect(x, 38, x, 39, '#1b1b22');
    for (const s of [-1, 1]) {
      const x = 28 + s * 21,
        y = 31 + w * s;
      p.oval(x, y, 4, 4, '#ece5d2');
      for (const k of [-3, 0, 3]) p.rect(x + k, y - 7, x + k + 1, y - 2, '#ece5d2');
    }
    p.ball(28, 23, 14, 11, '#f4efe2', '#c9bfa5', '#fffdf4');
    p.rect(20, 30, 36, 37, '#e4dcc6');
    for (const x of [21, 35]) {
      p.oval(x, 24, rage ? 5 : 4, 4, '#1d0b10');
      if (blink) p.rect(x - 2, 25, x + 2, 25, '#a8330f');
      else {
        p.oval(x, 25, rage ? 3 : 2, rage ? 3 : 2, rage ? '#ff2a10' : '#ff5a1f');
        p.rect(x, 24 + Math.round(Math.sin(t * 2)), x, 25, '#ffd23f');
      }
    }
    p.poly(
      [
        [28, 27],
        [31, 31],
        [25, 31],
      ],
      '#1d0b10',
    );
    for (const x of [23, 26, 29, 32]) p.rect(x, 33, x, 37, '#1d0b10');
    p.poly(
      [
        [15, 14],
        [12, 3],
        [20, 8],
        [28, 1],
        [36, 8],
        [44, 3],
        [41, 14],
      ],
      '#ffcf3f',
    );
    p.rect(15, 12, 41, 15, '#e0a020');
    for (const [x, color] of [
      [20, '#d9323a'],
      [28, '#53e0d6'],
      [36, '#d9323a'],
    ] as const)
      p.rect(x - 1, 12, x + 1, 14, color);
    for (const [x, y] of [
      [12, 3],
      [28, 2],
      [44, 3],
    ])
      p.oval(x, y, 1.5, 1.5, '#fff3c4');
  },
};

// time в мс: босс покачивается и моргает раз в несколько секунд
export function drawBossSprite(canvas: HTMLCanvasElement, look: BossKey, time: number, rage = false) {
  if (canvas.width !== BOSS_W) canvas.width = BOSS_W;
  if (canvas.height !== BOSS_H) canvas.height = BOSS_H;
  const c = canvas.getContext('2d')!,
    p = pixelPainter(BOSS_W, BOSS_H);
  c.clearRect(0, 0, BOSS_W, BOSS_H);
  BOSS_PAINTERS[look](p, time / (rage ? 170 : 300), time % 3200 < 160, rage);
  p.paint(c);
}

// босс на холсте страницы; спрайт у каждого холста свой, на страницу его выводит кисть
const sprites = new WeakMap<HTMLCanvasElement, HTMLCanvasElement>();
export function showBoss(
  canvas: HTMLCanvasElement,
  look: BossKey,
  time: number,
  rage = false,
  drawOver?: (c: Brush) => void,
) {
  if (canvas.width !== BOSS_W) canvas.width = BOSS_W;
  if (canvas.height !== BOSS_H) canvas.height = BOSS_H;
  let sprite = sprites.get(canvas);
  if (!sprite) sprites.set(canvas, (sprite = el('canvas')));
  drawBossSprite(sprite, look, time, rage);
  paintCanvas(canvas, c => {
    c.imageSmoothingEnabled = false;
    c.drawImage(sprite, 0, 0);
    drawOver?.(c);
  });
}
