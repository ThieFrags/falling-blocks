/** ЭЛТ-экран: строки, стекло и полоса. Рисунок не меняется, поэтому лежит на своём холсте и не ждёт кадра */
import { el, reducedMotion } from '../../common/dom';
import { paintBand, paintGlass, paintScanlines } from './glow-textures';

const BAND_MS = 7000; // за сколько полоса проходит поле
const BAND_SHARE = 160 / 600; // её высота от высоты поля

// строки должны быть чёткими, поэтому холст плотный, как экран
const density = () => Math.min(devicePixelRatio, 2);

export function createCrt(host: HTMLElement) {
  const box = el('div', 'crt');
  const screen = el('canvas');
  const band = paintBand();
  const lines = paintScanlines();
  const glass = paintGlass();
  box.append(screen, band);
  host.append(box);
  let width = 0,
    drawnDensity = 0,
    bandTime = 0;

  function paintScreen() {
    drawnDensity = density();
    const w = Math.ceil(width * drawnDensity),
      h = w * 2;
    Object.assign(screen, { width: w, height: h });
    // точка холста в точку экрана, иначе строки размоет
    Object.assign(screen.style, { width: `${w / drawnDensity}px`, height: `${h / drawnDensity}px` });
    const c = screen.getContext('2d')!;
    c.scale(drawnDensity, drawnDensity); // строка всегда три точки экрана
    c.imageSmoothingEnabled = false;
    c.fillStyle = c.createPattern(lines, 'repeat')!;
    c.fillRect(0, 0, w, h);
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.imageSmoothingEnabled = true;
    c.drawImage(glass, 0, 0, w, h);
  }

  return {
    resize(boardWidth: number) {
      width = boardWidth;
      drawnDensity = 0;
    },
    draw(dt: number, isOn: boolean) {
      box.hidden = !isOn;
      if (!isOn) return;
      if (drawnDensity !== density()) paintScreen();
      band.hidden = reducedMotion();
      bandTime = (bandTime + dt) % BAND_MS;
      const height = width * 2;
      const top = height * ((1 + BAND_SHARE) * (bandTime / BAND_MS) - BAND_SHARE);
      band.style.transform = `translateY(${top}px)`;
    },
    destroy: () => box.remove(),
  };
}
