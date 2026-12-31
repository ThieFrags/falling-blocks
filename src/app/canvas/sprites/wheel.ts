/** круг UPGRADER: зелёный сектор равен шансу, по ободу лампочки */
import type { RiskKey } from '../../../domain/types';

const SIZE = 88, // пикселей спрайта
  OUTER = 37,
  INNER = 25,
  NOTCHES = 24,
  BULB_RADIUS = 41,
  BULB_SIZE = 3,
  BULBS = 24;
const COLORS = {
  win: ['#58c95a', '#3f9e47'],
  lose: ['#7d2433', '#5f1927'],
  rim: '#e0a92a',
  dark: '#120d0a',
};
const BULB_COLORS: Record<RiskKey, string> = { calm: '#ffe9a0', bold: '#ffb52e', allIn: '#ff5a48' };
const BULB_OFF = '#3a2c1c',
  BULB_WON = '#a6ff9c';

export type WheelMood = 'idle' | 'spin' | 'won' | 'lost' | 'cold';

// раз в сколько мс сдвигаются огни
const LIGHT_MS: Record<WheelMood, number> = { idle: 700, spin: 60, won: 140, lost: Infinity, cold: Infinity };
const CHASE_GAP = 4; // в разгоне горит каждая четвёртая

export const lightStep = (mood: WheelMood, time: number) => Math.floor(time / LIGHT_MS[mood]);

function isLit(mood: WheelMood, bulb: number, step: number) {
  if (mood === 'idle') return (bulb + step) % 2 === 0;
  if (mood === 'spin') return (((bulb - step) % CHASE_GAP) + CHASE_GAP) % CHASE_GAP === 0;
  return mood === 'won' && step % 2 === 0;
}

// начало наверху, дальше по часовой стрелке, 0…1
export function drawWheel(
  canvas: HTMLCanvasElement,
  { chance, mood, risk, step }: { chance: number; mood: WheelMood; risk: RiskKey; step: number },
) {
  canvas.width = canvas.height = SIZE;
  const c = canvas.getContext('2d')!,
    middle = (SIZE - 1) / 2;
  for (let y = 0; y < SIZE; y++)
    for (let x = 0; x < SIZE; x++) {
      const dx = x - middle,
        dy = y - middle,
        r = Math.hypot(dx, dy);
      if (r > OUTER || r < INNER) continue;
      const turn = (Math.atan2(dx, -dy) / (2 * Math.PI) + 1) % 1,
        tone = Math.floor(turn * NOTCHES) % 2;
      c.fillStyle =
        r > OUTER - 2
          ? COLORS.rim
          : r > OUTER - 3 || r < INNER + 1
            ? COLORS.dark
            : COLORS[turn < chance ? 'win' : 'lose'][tone];
      c.fillRect(x, y, 1, 1);
    }
  for (let i = 0; i < BULBS; i++) {
    const angle = (i / BULBS) * 2 * Math.PI,
      x = Math.round(middle + Math.sin(angle) * BULB_RADIUS - BULB_SIZE / 2),
      y = Math.round(middle - Math.cos(angle) * BULB_RADIUS - BULB_SIZE / 2);
    c.fillStyle = isLit(mood, i, step) ? (mood === 'won' ? BULB_WON : BULB_COLORS[risk]) : BULB_OFF;
    c.fillRect(x, y, BULB_SIZE, BULB_SIZE);
  }
}

const EDGE = 0.008; // стрелка не встаёт на самую границу: иначе не разобрать, чья взяла

export function restTurn(roll: number, chance: number) {
  const [from, to] = roll < chance ? [0, chance] : [chance, 1],
    edge = Math.min(EDGE, (to - from) / 2);
  return Math.min(to - edge, Math.max(from + edge, roll));
}
