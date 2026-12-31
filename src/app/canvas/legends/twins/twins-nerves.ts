/** Близнецы: нервы вдоль поля. Во второй фазе срастаются, в ярости от них остаются обрывки */
import type { Side } from '../../../../domain/arena/mechanics/split-field';
import { SIDES } from '../../../../domain/arena/mechanics/split-field';
import { EYE_COLORS, EYE_PIXEL } from './twins-eye';
import { WELL, edgeOf, inward } from './twins-layout';
import type { Brush } from '../../pixi/brush';

const P = EYE_PIXEL;
const ROWS = Math.floor(WELL.height / P);
const OFFSET = 14; // от края поля до середины жгута

export interface NerveLook {
  time: number;
  reach: Record<Side, number>; // какую долю высоты поля прошёл нерв этого глаза
  dry: Record<Side, boolean>;
  whip: Record<Side, number>; // 0…1: обрывок хлещет
  pulse: number | null; // сигнал от середины к глазам, 0…1
}

// Два нерва обвивают друг друга: каждый начинается у своего глаза
export function drawNerves(c: Brush, look: NerveLook) {
  for (const hand of [-1, 1]) {
    const center = hand < 0 ? WELL.x - OFFSET : WELL.x + WELL.width + OFFSET;
    // сначала дальняя нить каждого витка, потом ближняя
    for (const isFront of [false, true])
      for (const side of SIDES) drawStrand(c, look, side, hand, center, isFront);
  }
}

function drawStrand(
  c: Brush,
  { time, reach, dry, whip, pulse }: NerveLook,
  side: Side,
  hand: number,
  center: number,
  isFront: boolean,
) {
  const [dark, base, light] = dry[side] ? ['#3b3540', '#5d5662', '#7d7680'] : EYE_COLORS[side].fiber,
    rows = Math.round(ROWS * reach[side]);
  for (let row = -5; row < rows; row++) {
    const y = edgeOf(side) + inward(side) * row * P,
      turn = y * 0.034 + time * 0.0006 + (side === 'up' ? 0 : Math.PI);
    if (Math.cos(turn) > 0 !== isFront) continue;
    const end = rows - row,
      loose = whip[side] * Math.sin(time * 0.012 + row * 0.16 + hand) * (row / Math.max(rows, 1)) * 13,
      root = row < 4 ? hand * (4 - row) * -2.5 : 0, // у глаза нерв уходит под веко
      x = Math.round((center + Math.sin(turn) * 5 + loose + root) / P) * P,
      half = end < 4 ? 1 : 2;
    const top = side === 'up' ? y : y - P;
    // сигнал идёт от середины поля к глазу
    const isLit = pulse !== null && Math.abs(row / ROWS - 0.5 * (1 - pulse)) < 0.03;
    c.fillStyle = '#120c16';
    c.fillRect(x - (half + 1) * P, top, (half * 2 + 2) * P, P);
    c.fillStyle = isLit ? '#ffffff' : base;
    c.fillRect(x - half * P, top, half * 2 * P, P);
    if (isLit) continue;
    c.fillStyle = light;
    c.fillRect(x - half * P, top, P, P);
    c.fillStyle = dark;
    c.fillRect(x + (half - 1) * P, top, P, P);
  }
}
