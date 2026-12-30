/** слой света: сцена PixiJS. Импортировать только лениво, см. effects/glow/glow */
import { Container, Sprite, Texture, Ticker, WebGLRenderer } from 'pixi.js';
import { SURPRISE_BOX } from '../../../domain/config/modes/boss-phases';
import { boss, game } from '../../../domain/state/state';
import { boxCorner, hasCurse } from '../../../domain/rules/boss';
import { reducedMotion } from '../../common/dom';
import { hexOf } from '../../canvas/field/block';
import { CELL, boardRect } from '../../canvas/field/canvas';
import type { Flash } from '../../canvas/field/fx';
import { fx } from '../../canvas/field/fx';
import { BOX_COLOR } from '../../canvas/field/surprise-box';
import { createCrt } from './glow-crt';
import { paintEdges, paintHalo, paintWave } from './glow-textures';

const W = 300,
  H = 600; // поле в своих единицах, как на его холсте
const MARGIN = 60; // на столько свет выходит за поле; то же число в styles/glow, как доля ширины
const LIGHT_DETAIL = 0.25; // свет и так размыт: холст вчетверо мельче, а растягивает его браузер
const RGB = 0b1110; // биты маски: красный, зелёный, синий, непрозрачность
const FIRE = '#ffbe50';

export interface GlowScene {
  draw(dt: number, isGlowing: boolean, isCrt: boolean): void;
  destroy(): void;
}

// Пятна света каждый кадр разные, поэтому спрайты не пересоздаём, а берём из запаса.
function createPool(texture: Texture, parent: Container) {
  const sprites: Sprite[] = [];
  let used = 0;
  return {
    put(x: number, y: number, radius: number, color: string, alpha: number) {
      let sprite = sprites[used++];
      if (!sprite) {
        sprite = new Sprite({ texture, anchor: 0.5, blendMode: 'add' });
        sprites.push(sprite);
        parent.addChild(sprite);
      }
      sprite.visible = true;
      sprite.position.set(x, y);
      sprite.setSize(radius * 2);
      sprite.tint = color;
      sprite.alpha = alpha;
    },
    // остальные с прошлого кадра прячем
    finish() {
      for (let i = used; i < sprites.length; i++) sprites[i].visible = false;
      used = 0;
    },
  };
}

export async function createGlowScene(host: HTMLElement): Promise<GlowScene> {
  // У PixiJS свой счётчик кадров для уборки памяти. Нам он не нужен: рисует игровой цикл, а текстур мало.
  Ticker.system.autoStart = false;
  Ticker.system.stop();
  const renderer = new WebGLRenderer();
  await renderer.init({
    width: 1,
    height: 1,
    backgroundAlpha: 0,
    autoDensity: true,
    gcActive: false,
    skipExtensionImports: true, // без событий, доступности и фильтров
  });
  const canvas = renderer.canvas;
  const crt = createCrt(host); // под светом: иначе строки гасят вспышку до серого
  host.append(canvas);

  const stage = new Container();
  const light = new Container();
  // на холст пишем цвет без непрозрачности: тогда браузер прибавляет свет к полю, а не закрывает поле им
  light.mask = RGB;
  const halos = new Container();
  const waves = new Container();
  const edges = new Sprite({
    texture: Texture.from(paintEdges((W + MARGIN * 2) / 4, (H + MARGIN * 2) / 4, MARGIN / 4)),
    position: { x: -MARGIN, y: -MARGIN },
    width: W + MARGIN * 2,
    height: H + MARGIN * 2,
    blendMode: 'erase',
  });
  light.addChild(halos, waves, edges);
  stage.addChild(light);
  const halo = createPool(Texture.from(paintHalo()), halos);
  const wave = createPool(Texture.from(paintWave()), waves);

  // размер узнаём от браузера, а не меряем каждый кадр
  let width = 0;
  let isResized = false;
  const observer = new ResizeObserver(([entry]) => {
    width = entry.contentRect.width; // 0, пока экран игры закрыт
    isResized = true;
  });
  observer.observe(host);

  function fit() {
    if (!isResized) return;
    isResized = false;
    const scale = width / (W + MARGIN * 2);
    renderer.resize(width, scale * (H + MARGIN * 2), LIGHT_DETAIL);
    light.scale.set(scale);
    light.position.set(MARGIN * scale);
    crt.resize(W * scale);
  }

  let drawnLook = '';

  function draw(dt: number, isGlowing: boolean, isCrt: boolean) {
    if (!width || renderer.context.isLost) return; // вернётся: PixiJS сама загрузит всё заново
    // на паузе dt 0: перерисовываем, только если сменили размер окна или настройку
    const look = `${isGlowing} ${isCrt}`;
    if (!dt && !isResized && look === drawnLook) return;
    drawnLook = look;
    fit();
    crt.draw(dt, isCrt);
    canvas.hidden = !isGlowing;
    if (!isGlowing) return;
    lightPiece(halo);
    lightBlasts(halo, wave);
    halo.finish();
    wave.finish();
    renderer.render(stage);
  }

  return {
    draw,
    destroy() {
      observer.disconnect();
      canvas.remove();
      crt.destroy();
      stage.destroy({ children: true, texture: true, textureSource: true });
      renderer.destroy();
    },
  };
}

type Pool = ReturnType<typeof createPool>;

// фигура, которой управляет игрок, светится своим цветом; из-под чернил босса свет её не выдаёт
function lightPiece(halo: Pool) {
  if (game.state === 'idle' || game.state === 'over' || boss.dying || hasCurse('ink')) return;
  const { m, x, y, c, isBoxed } = game.piece;
  if (isBoxed) {
    const [left, top] = boxCorner(game.piece),
      { width, height } = SURPRISE_BOX;
    halo.put((left + width / 2) * CELL, (top + height / 2) * CELL, 90, BOX_COLOR, 0.5);
    return;
  }
  const color = hexOf(c);
  m.forEach((row, j) =>
    row.forEach((cell, i) => {
      if (cell && y + j >= 0) halo.put((x + i + 0.5) * CELL, (y + j + 0.5) * CELL, 46, color, 0.3);
    }),
  );
}

// вспышки на поле и взрывы больших эффектов: пятно света и волна от него
function lightBlasts(halo: Pool, wave: Pool) {
  const isCalm = reducedMotion();
  const blast = (x: number, y: number, size: number, k: number, strength: number) => {
    const fade = 1 - k;
    halo.put(x, y, (isCalm ? 150 : 90 + 130 * k) * size, FIRE, 0.5 * fade * fade * strength);
    if (!isCalm) wave.put(x, y, (24 + 210 * Math.sqrt(k)) * size, FIRE, 0.75 * fade * strength);
  };
  const flashes: Flash[] = [];
  for (const p of fx.particles) if (p.flash) flashes.push(p);
  // за четыре ряда вспышек дюжина: вместе они не должны забелить поле
  const strength = 1 / Math.sqrt(Math.max(1, flashes.length / 2));
  for (const p of flashes) blast(p.px, p.py, p.size ?? 0.6, 1 - p.life / p.max, strength);

  if (!fx.shows.some(show => show.rings.length)) return;
  const board = boardRect(); // кольца больших эффектов считаются от угла страницы
  const scale = board.width / W;
  for (const show of fx.shows)
    for (const ring of show.rings)
      blast(
        (ring.x - board.left) / scale,
        (ring.y - board.top) / scale,
        ring.size * 0.6,
        1 - Math.max(0, ring.life) / ring.max,
        0.8,
      );
}
