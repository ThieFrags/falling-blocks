/** рисование по пикселям */
// Рисование по пикселям без сглаживания: спрайты боссов и предметов.
export function pixelPainter(w, h) {
  const px = Array(w * h).fill(null);
  const dot = (x, y, color) => {
    x = Math.round(x);
    y = Math.round(y);
    if (x >= 0 && x < w && y >= 0 && y < h) px[y * w + x] = color;
  };
  const rect = (x0, y0, x1, y1, color) => {
    for (let y = Math.round(y0); y <= Math.round(y1); y++)
      for (let x = Math.round(x0); x <= Math.round(x1); x++) dot(x, y, color);
  };
  const oval = (cx, cy, rx, ry, color) => {
    for (let y = Math.floor(cy - ry); y <= cy + ry + 1; y++)
      for (let x = Math.floor(cx - rx); x <= cx + rx + 1; x++)
        if (((x - cx) / (rx + 0.35)) ** 2 + ((y - cy) / (ry + 0.35)) ** 2 <= 1) dot(x, y, color);
  };
  const line = (x0, y0, x1, y1, color) => {
    const n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))) || 1;
    for (let i = 0; i <= n; i++) dot(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, color);
  };
  const poly = (points, color) => {
    const ys = points.map(p => p[1]);
    for (let y = Math.floor(Math.min(...ys)); y <= Math.max(...ys); y++) {
      const cuts = [];
      points.forEach(([x0, y0], i) => {
        const [x1, y1] = points[(i + 1) % points.length];
        if (y0 <= y !== y1 <= y) cuts.push(x0 + ((y - y0) * (x1 - x0)) / (y1 - y0));
      });
      cuts.sort((a, b) => a - b);
      for (let i = 0; i + 1 < cuts.length; i += 2) rect(cuts[i], y, cuts[i + 1], y, color);
    }
    points.forEach((p, i) => line(...p, ...points[(i + 1) % points.length], color));
  };
  // дуга толщиной size; углы в градусах по часовой от направления вправо
  const arc = (cx, cy, r, from, to, size, color) => {
    for (let y = Math.floor(cy - r); y <= cy + r; y++)
      for (let x = Math.floor(cx - r); x <= cx + r; x++) {
        const d = Math.hypot(x - cx, y - cy),
          a = ((Math.atan2(y - cy, x - cx) * 180) / Math.PI + 360) % 360;
        if (d <= r && d > r - size && a >= from && a <= to) dot(x, y, color);
      }
  };
  const ball = (x, y, rx, ry, color, shade, light) => {
    oval(x, y, rx, ry, shade);
    oval(x, y - 1, rx, ry - 1, color);
    oval(x - rx * 0.35, y - ry * 0.45, rx * 0.4, ry * 0.3, light);
  };
  // тёмный контур вокруг силуэта и перенос на холст
  const paint = (c, dx = 0, dy = 0) => {
    const solid = (x, y) => x >= 0 && x < w && y >= 0 && y < h && px[y * w + x];
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const color =
          px[y * w + x] ||
          ((solid(x + 1, y) || solid(x - 1, y) || solid(x, y + 1) || solid(x, y - 1)) && '#120c16');
        if (!color) continue;
        c.fillStyle = color;
        c.fillRect(dx + x, dy + y, 1, 1);
      }
  };
  return { dot, rect, oval, line, poly, arc, ball, paint };
}
