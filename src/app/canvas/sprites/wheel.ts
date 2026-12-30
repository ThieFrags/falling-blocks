/** круг UPGRADER: зелёный сектор равен шансу */
const SIZE = 76, // пикселей спрайта
  OUTER = 37,
  INNER = 25,
  NOTCHES = 24;
const COLORS = {
  win: ['#58c95a', '#3f9e47'],
  lose: ['#7d2433', '#5f1927'],
  rim: '#e0a92a',
  dark: '#120d0a',
};

// начало наверху, дальше по часовой стрелке, 0…1
export function drawWheel(canvas: HTMLCanvasElement, chance: number) {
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
}

const EDGE = 0.008; // стрелка не встаёт на самую границу: иначе не разобрать, чья взяла

export function restTurn(roll: number, chance: number) {
  const [from, to] = roll < chance ? [0, chance] : [chance, 1],
    edge = Math.min(EDGE, (to - from) / 2);
  return Math.min(to - edge, Math.max(from + edge, roll));
}
