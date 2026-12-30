/** Хранитель времени: пиксельные детали совы-часов. Каждая рисуется один раз и дальше лежит готовой */
import { type PixelPainter, pixelPainter } from '../../sprites/pixels';
import { BRASS, GHOST, GLOW, INK, IVORY, TEAL } from './keeper-layout';

const ready = new Map<string, HTMLCanvasElement>();

function sprite(key: string, w: number, h: number, draw: (p: PixelPainter) => void) {
  const known = ready.get(key);
  if (known) return known;
  const canvas = Object.assign(document.createElement('canvas'), { width: w, height: h }),
    painter = pixelPainter(w, h);
  draw(painter);
  painter.paint(canvas.getContext('2d')!);
  ready.set(key, canvas);
  return canvas;
}

const mirror = (points: number[][], width: number) => points.map(([x, y]) => [width - x, y]);

// перья чешуёй по овалу
function plumage(p: PixelPainter, cx: number, cy: number, rx: number, ry: number, color: string) {
  for (let row = 0, y = cy - ry + 4; y < cy + ry - 3; y += 5, row++)
    for (let x = cx - rx + (row % 2 ? 6 : 2); x < cx + rx - 2; x += 8)
      if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 < 0.86) {
        p.line(x - 2, y, x - 1, y + 2, color);
        p.dot(x, y + 2, color);
        p.line(x + 1, y + 2, x + 2, y, color);
      }
}

// ---------- тело: овал перьев, на нём циферблат; центр в середине ----------
export const BODY = { w: 110, h: 106 };
export const bodySprite = () =>
  sprite('body', BODY.w, BODY.h, p => {
    p.oval(55, 53, 50, 50, TEAL.dark);
    p.oval(54, 51, 48, 48, TEAL.base);
    plumage(p, 55, 53, 49, 49, TEAL.soft);
  });

// ободок с заклёпками и гнёздами под номера
export const RIM = 88;
export const rimSprite = (isOpen: boolean) =>
  sprite(`rim${isOpen}`, RIM, RIM, p => {
    const c = RIM / 2;
    p.oval(c, c, 42, 42, BRASS.dark);
    p.oval(c - 0.5, c - 1, 41, 41, BRASS.base);
    p.arc(c, c, 41, 190, 300, 2, BRASS.light);
    p.oval(c, c, 37.4, 37.4, BRASS.dark);
    p.oval(c, c, 36.4, 36.4, isOpen ? '#0b1620' : IVORY.dark);
    if (!isOpen) p.oval(c, c + 0.6, 35.4, 35.4, IVORY.base);
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6;
      p.oval(c + Math.cos(a) * 39.4, c + Math.sin(a) * 39.4, 0.9, 0.9, i % 3 ? BRASS.dark : BRASS.light);
      if (isOpen) continue;
      p.line(
        c + Math.cos(a) * 33,
        c + Math.sin(a) * 33,
        c + Math.cos(a) * 35,
        c + Math.sin(a) * 35,
        BRASS.dark,
      );
    }
    if (!isOpen) return;
    // осколки стекла, оставшиеся в ободке
    for (const [deg, size] of [
      [18, 9],
      [62, 6],
      [84, 11],
      [118, 7],
      [160, 10],
      [205, 6],
      [246, 11],
      [282, 8],
      [330, 7],
    ]) {
      const a = (deg * Math.PI) / 180,
        at = (r: number, turn: number) => [c + Math.cos(a + turn) * r, c + Math.sin(a + turn) * r];
      p.poly([at(36, -0.09), at(36, 0.1), at(36 - size, 0.03)], '#4f8f9c');
      p.line(at(36, -0.06)[0], at(36, -0.06)[1], at(37 - size, 0.02)[0], at(37 - size, 0.02)[1], GHOST);
    }
  });

// ---------- голова ----------
export const HEAD = { w: 76, h: 62, x: 38, y: 36, eye: 14 }; // x, y: между глазами
export type Mood = 'calm' | 'keen' | 'hurt' | 'smug' | 'dead' | 'back';

const EYE_R = 10;

export const headSprite = (isOpen: boolean, lid: number, mood: Mood) =>
  sprite(`head${isOpen}${lid}${mood}`, HEAD.w, HEAD.h, p => {
    const { w, x: cx, y: cy, eye } = HEAD;
    // «уши»: у спящего обвисли в стороны, у проснувшегося торчат часовыми стрелками
    const ear = isOpen
      ? [
          [18, 22],
          [13, 11],
          [9, 9],
          [12, 0],
          [18, 7],
          [17, 10],
          [28, 16],
        ]
      : [
          [12, 30],
          [2, 17],
          [1, 10],
          [12, 13],
          [28, 16],
        ];
    p.poly(ear, isOpen ? BRASS.base : TEAL.base);
    p.poly(mirror(ear, w), isOpen ? BRASS.dark : TEAL.base);
    p.line(ear[2][0] + 2, ear[2][1] + 2, 20, 20, isOpen ? BRASS.light : TEAL.light);
    p.line(w - ear[2][0] - 2, ear[2][1] + 2, w - 20, 20, isOpen ? BRASS.base : TEAL.soft);
    p.oval(cx, cy + 1, 31, 23, TEAL.dark);
    p.oval(cx, cy - 1, 30, 22, TEAL.base);
    if (mood === 'back') {
      plumage(p, cx, cy, 30, 23, TEAL.light);
      // заводной ключ на затылке
      p.oval(cx - 5, cy, 5, 4, BRASS.base);
      p.oval(cx + 5, cy, 5, 4, BRASS.base);
      p.oval(cx - 5, cy, 2.4, 1.6, TEAL.dark);
      p.oval(cx + 5, cy, 2.4, 1.6, TEAL.dark);
      p.rect(cx - 1, cy - 2, cx + 1, cy + 3, BRASS.light);
      return;
    }
    plumage(p, cx, cy - 14, 22, 9, TEAL.soft);
    for (const side of [-1, 1]) {
      const ex = cx + side * eye;
      // лицевой диск лучами, как у настоящей совы
      p.oval(ex, cy, 15, 15, TEAL.soft);
      for (let i = 0; i < 16; i++) {
        const a = (i * Math.PI) / 8;
        p.line(
          ex + Math.cos(a) * 12,
          cy + Math.sin(a) * 12,
          ex + Math.cos(a) * 15,
          cy + Math.sin(a) * 15,
          TEAL.light,
        );
      }
      p.oval(ex, cy, EYE_R + 2, EYE_R + 2, BRASS.dark);
      p.oval(ex, cy - 0.5, EYE_R + 1.4, EYE_R + 1.2, BRASS.base);
      p.oval(ex, cy, EYE_R, EYE_R, INK);
      drawEye(p, ex, cy, isOpen, lid, mood);
    }
    // брови сходятся к клюву
    const brow = [
      [cx, cy - 4],
      [cx - 27, cy - (isOpen ? 21 : 15)],
      [cx - 24, cy - (isOpen ? 15 : 12)],
      [cx - 4, cy + 1],
    ];
    p.poly(brow, TEAL.dark);
    p.poly(mirror(brow, w), TEAL.dark);
    p.line(cx - 26, cy - (isOpen ? 20 : 14), cx, cy - 4, TEAL.light);
    p.line(cx + 26, cy - (isOpen ? 20 : 14), cx, cy - 4, TEAL.soft);
    // клюв
    p.poly(
      [
        [cx - 5, cy + 5],
        [cx + 5, cy + 5],
        [cx + 1, cy + 17],
        [cx - 1, cy + 17],
      ],
      BRASS.base,
    );
    p.line(cx - 3, cy + 6, cx, cy + 15, BRASS.light);
    p.line(cx + 4, cy + 6, cx + 1, cy + 16, BRASS.dark);
    if (mood === 'smug' || mood === 'hurt') {
      p.poly(
        [
          [cx - 3, cy + 17],
          [cx + 3, cy + 17],
          [cx, cy + 21],
        ],
        '#5a1a24',
      );
    }
  });

function drawEye(p: PixelPainter, x: number, y: number, isOpen: boolean, lid: number, mood: Mood) {
  if (mood === 'hurt' || mood === 'smug') {
    // зажмурился от боли или довольно щурится
    p.oval(x, y, EYE_R - 1, EYE_R - 1, TEAL.soft);
    const up = mood === 'smug' ? -1 : 1;
    for (const k of [0, 1]) {
      p.line(x - 7, y + 3 * -up + k, x, y + 3 * up + k, GHOST);
      p.line(x, y + 3 * up + k, x + 7, y + 3 * -up + k, GHOST);
    }
    return;
  }
  const face = mood === 'dead' ? '#8d8672' : isOpen ? '#0f3440' : IVORY.base;
  p.oval(x, y, EYE_R - 1, EYE_R - 1, face);
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    p.dot(x + Math.cos(a) * 8, y + Math.sin(a) * 8, isOpen ? GLOW : BRASS.dark);
  }
  if (!lid) return;
  // веко сверху: lid в пикселях
  for (let j = -EYE_R; j < -EYE_R + lid; j++) {
    const half = Math.sqrt(Math.max(0, (EYE_R - 0.6) ** 2 - j * j));
    p.rect(x - half, y + j, x + half, y + j, TEAL.soft);
  }
  const edge = -EYE_R + lid,
    half = Math.sqrt(Math.max(0, (EYE_R - 0.6) ** 2 - edge * edge));
  p.rect(x - half, y + edge, x + half, y + edge, TEAL.dark);
}

// ---------- крылья. Точка крепления: плечо ----------
export const FOLDED = { w: 30, h: 80, x: 22, y: 6 };
export const foldedWing = () =>
  sprite('folded', FOLDED.w, FOLDED.h, p => {
    const feather = (points: number[][], color: string, edge: string) => {
      p.poly(points, color);
      p.line(points[1][0], points[1][1], points[2][0], points[2][1], edge);
    };
    feather(
      [
        [20, 20],
        [14, 40],
        [19, 78],
        [26, 50],
      ],
      TEAL.dark,
      TEAL.soft,
    );
    feather(
      [
        [14, 20],
        [8, 36],
        [12, 70],
        [21, 46],
      ],
      TEAL.base,
      TEAL.light,
    );
    feather(
      [
        [10, 14],
        [3, 30],
        [5, 60],
        [15, 42],
      ],
      TEAL.dark,
      TEAL.soft,
    );
    p.oval(16, 18, 11, 15, TEAL.dark);
    p.oval(15, 17, 11, 14, TEAL.soft);
    plumage(p, 15, 18, 11, 15, TEAL.light);
    // латунные кончики
    for (const [x, y] of [
      [19, 76],
      [12, 68],
      [5, 58],
    ]) {
      p.rect(x - 1, y - 4, x + 1, y, BRASS.base);
      p.dot(x, y - 4, BRASS.light);
    }
  });

// плечо, из которого растут поднятые перья
export const shoulderSprite = () =>
  sprite('shoulder', 32, 34, p => {
    p.poly(
      [
        [4, 8],
        [27, 8],
        [22, 32],
        [8, 28],
      ],
      TEAL.dark,
    );
    p.oval(15, 11, 13, 9, TEAL.soft);
    plumage(p, 15, 12, 13, 9, TEAL.light);
    for (const x of [6, 13, 20, 26]) p.oval(x, 4, 2, 2, BRASS.base);
  });

// во второй фазе перья это часовые стрелки, поднятые вверх
export const BLADE = { w: 13, h: 74, x: 6, y: 70 };
export const bladeSprite = (isMint: boolean) =>
  sprite(`blade${isMint}`, BLADE.w, BLADE.h, p => {
    const [dark, base, light] = isMint ? ['#2c7f86', GLOW, GHOST] : [BRASS.dark, BRASS.base, BRASS.light];
    p.rect(5, 20, 7, 70, base);
    p.rect(7, 20, 7, 70, dark);
    p.poly(
      [
        [6, 1],
        [11, 18],
        [6, 27],
        [1, 18],
      ],
      base,
    );
    p.poly(
      [
        [6, 3],
        [11, 18],
        [6, 26],
      ],
      dark,
    );
    p.line(6, 2, 2, 17, light);
    p.oval(6, 40, 4, 4, base);
    p.oval(6, 40, 1.6, 1.6, TEAL.dark);
    p.oval(6, 66, 4, 4, dark);
  });

// ---------- жёрдочка, лапы, маятник, гири ----------
export const PERCH = { w: 108, h: 12 };
export const perchSprite = () =>
  sprite('perch', PERCH.w, PERCH.h, p => {
    p.rect(1, 3, 106, 8, BRASS.base);
    p.rect(1, 3, 106, 3, BRASS.light);
    p.rect(1, 8, 106, 8, BRASS.dark);
    for (const x of [3, 104]) p.rect(x - 1, 1, x + 1, 10, BRASS.dark);
  });

export const CLAW = { w: 20, h: 16 };
export const clawSprite = () =>
  sprite('claw', CLAW.w, CLAW.h, p => {
    p.rect(6, 0, 13, 5, TEAL.base);
    for (const x of [3, 9, 15]) {
      p.rect(x - 1, 4, x + 1, 11, BRASS.base);
      p.rect(x - 1, 4, x - 1, 9, BRASS.light);
      p.rect(x, 12, x, 14, INK);
    }
  });

export const BOB = { w: 26, h: 56, x: 13 };
export const bobSprite = (isMint: boolean) =>
  sprite(`bob${isMint}`, BOB.w, BOB.h, p => {
    p.rect(12, 0, 13, 34, isMint ? '#5b9aa8' : BRASS.dark);
    p.oval(13, 42, 11, 11, isMint ? '#2c7f86' : BRASS.dark);
    p.oval(12.5, 41, 10, 10, isMint ? GLOW : BRASS.base);
    p.arc(13, 42, 9, 190, 280, 2, isMint ? GHOST : BRASS.light);
    p.oval(13, 42, 4, 4, isMint ? GHOST : BRASS.dark);
    p.oval(13, 42, 2, 2, isMint ? TEAL.dark : IVORY.light);
  });

export const WEIGHT = { w: 10, h: 24 };
export const weightSprite = () =>
  sprite('weight', WEIGHT.w, WEIGHT.h, p => {
    p.oval(5, 12, 3.4, 9, BRASS.dark);
    p.oval(4.6, 11, 2.8, 8, BRASS.base);
    for (const y of [6, 10, 14, 18]) p.line(2, y, 7, y - 2, BRASS.dark);
  });

// ---------- шестерня: зубьев столько, чтобы читалась и маленькой ----------
export const GEAR = 34;
export const gearSprite = (color: 'brass' | 'dark' | 'mint') =>
  sprite(`gear${color}`, GEAR, GEAR, p => {
    const [dark, base, light] = {
      brass: [BRASS.dark, BRASS.base, BRASS.light],
      dark: ['#12222e', '#1f3746', '#2e5163'],
      mint: ['#1f5a62', '#3d9aa0', GLOW],
    }[color];
    const c = GEAR / 2;
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5,
        at = (r: number, turn: number) => [c + Math.cos(a + turn) * r, c + Math.sin(a + turn) * r];
      p.poly([at(11, -0.2), at(15.4, -0.12), at(15.4, 0.12), at(11, 0.2)], base);
    }
    p.oval(c, c, 12, 12, dark);
    p.oval(c - 0.4, c - 0.6, 11.4, 11.4, base);
    p.arc(c, c, 11, 190, 290, 2, light);
    p.oval(c, c, 7, 7, dark);
    for (const [x0, y0, x1, y1] of [
      [-8, 0, 8, 0],
      [0, -8, 0, 8],
    ])
      for (const k of [0, 1])
        p.line(
          c + x0 + (y0 ? k : 0),
          c + y0 + (x0 ? k : 0),
          c + x1 + (y0 ? k : 0),
          c + y1 + (x0 ? k : 0),
          base,
        );
    p.oval(c, c, 3, 3, light);
    p.oval(c, c, 1.2, 1.2, dark);
  });

// ---------- призрак игрока: капюшон, глаза и руки, которыми он держит фигуру ----------
export const SPIRIT = { w: 22, h: 20 };
export const spiritSprite = (isUp: boolean) =>
  sprite(`spirit${isUp}`, SPIRIT.w, SPIRIT.h, p => {
    p.oval(11, 8, 6, 7, GLOW);
    p.oval(10.6, 7.4, 5.4, 6.4, GHOST);
    p.rect(5, 9, 17, 15, GLOW);
    p.rect(6, 9, 15, 14, GHOST);
    p.line(4, 12, 1, isUp ? 14 : 16, GHOST);
    p.line(18, 12, 20, isUp ? 14 : 16, GLOW);
    p.rect(1, 17, 3, 18, GHOST);
    p.rect(19, 17, 20, 18, GHOST);
    p.oval(11, 8.5, 4, 3.6, TEAL.dark);
    p.rect(8, 8, 9, 9, GLOW);
    p.rect(13, 8, 14, 9, GLOW);
    for (const x of [6, 10, 14]) p.rect(x, 15, x + 1, 16, GHOST);
  });

// трещины стекла: чем сильнее побит, тем больше
const CRACKS = [
  [
    [
      [60, 14],
      [54, 26],
      [58, 32],
      [50, 40],
    ],
    [
      [54, 26],
      [44, 24],
    ],
  ],
  [
    [
      [18, 62],
      [28, 56],
      [30, 48],
      [40, 44],
    ],
    [
      [28, 56],
      [32, 64],
    ],
  ],
  [
    [
      [74, 58],
      [62, 54],
      [58, 60],
      [48, 52],
    ],
    [
      [62, 54],
      [66, 44],
    ],
    [
      [22, 26],
      [30, 30],
      [34, 24],
    ],
  ],
];
export const MAX_CRACKS = CRACKS.length;
export function cracksSprite(level: number) {
  const key = `cracks${level}`,
    known = ready.get(key);
  if (known) return known;
  const canvas = Object.assign(document.createElement('canvas'), { width: RIM, height: RIM }),
    c = canvas.getContext('2d')!;
  // без контура: трещина в один пиксель, рядом блик
  for (const line of CRACKS.slice(0, level).flat())
    line.slice(1).forEach(([x1, y1], i) => {
      const [x0, y0] = line[i],
        n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
      for (let k = 0; k <= n; k++) {
        const x = Math.round(x0 + ((x1 - x0) * k) / n),
          y = Math.round(y0 + ((y1 - y0) * k) / n);
        c.fillStyle = '#ffffff';
        c.fillRect(x + 1, y, 1, 1);
        c.fillStyle = '#3c5560';
        c.fillRect(x, y, 1, 1);
      }
    });
  ready.set(key, canvas);
  return canvas;
}
