/** слой света над полем: волны, свечение и ЭЛТ-экран на PixiJS */
import { game } from '../../../domain/state/state';
import { load, save } from '../../../domain/ports/saves';
import { $ } from '../../common/dom';
import type { GlowScene } from './glow-scene';

// Всё это украшение, и кадр с ним дороже, поэтому включает его сам игрок. Не загрузилось или нет WebGL, и игра идёт без него.
// Слой только смотрит на состояние и на искры из canvas/field/fx, сам ничего не меняет и случайность не берёт.
export const glow = {
  isGlowing: false, // волны и свечение
  isCrt: false,
  hasFailed: false, // о неудаче пишут настройки
};

let scene: GlowScene | null = null;
let isLoading = false;

const isOn = () => glow.isGlowing || glow.isCrt;

export function loadGlow() {
  glow.isGlowing = load('glow') === 'on';
  glow.isCrt = load('crt') === 'on';
  start();
}

export function toggleGlow() {
  glow.isGlowing = !glow.isGlowing;
  save('glow', glow.isGlowing ? 'on' : 'off');
  start();
}

export function toggleCrt() {
  glow.isCrt = !glow.isCrt;
  save('crt', glow.isCrt ? 'on' : 'off');
  start();
}

// библиотека большая: загружается один раз и только если слой включён
async function start() {
  $('glow').hidden = !isOn();
  if (!isOn() || scene || isLoading) return;
  isLoading = true;
  glow.hasFailed = false;
  try {
    const { createGlowScene } = await import('./glow-scene');
    scene = await createGlowScene($('glow'));
  } catch (error) {
    fail(error);
  }
  isLoading = false;
}

function fail(error: unknown) {
  console.warn('Свечение не включилось, играем без него', error);
  glow.hasFailed = true;
  $('glow').hidden = true;
  scene?.destroy();
  scene = null;
}

// каждый кадр, после поля; на паузе картинка замирает
export function tickGlow(dt: number) {
  if (!scene || !isOn()) return;
  try {
    scene.draw(game.state === 'pause' ? 0 : dt, glow.isGlowing, glow.isCrt);
  } catch (error) {
    fail(error);
  }
}
