/** босс, здоровье, пакости */
import { isBossFight, isHardBoss, isEnraged, bossItems } from '../features/boss';
import { $, el, random } from '../core/utils';
import { BOSSES, BOSS_ORDER, THROWABLES } from '../data/bosses';
import { boss, run } from '../core/state';
import { difficulty } from '../features/difficulty';
import { SPRITE_SIZE, drawSpin } from '../render/voxels';
import { infoRow } from './components';
import { WINDUP_MS } from '../config/rules';
import { tickBossScreen } from './boss-screen';
import { drawBossSprite } from '../render/boss-sprites';

// Босс во время боя: спрайт, здоровье, что он кидает и какие пакости действуют.
export function renderBossPanel() {
  const on = isBossFight();
  document.body.classList.toggle('boss', on);
  for (const id of ['bossbox', 'bossSprite', 'bossKit', 'curses']) $(id).hidden = !on;
  if (!on) return;
  const b = BOSSES[boss.key];
  $('bossName').textContent = b.name;
  $('bossHp').style.width = (boss.hp / boss.maxHp) * 100 + '%';
  $('bossHpText').textContent = boss.hp + ' / ' + boss.maxHp;
  $('bossRound').textContent =
    (run.active
      ? 'этаж ' + run.floor
      : isHardBoss()
        ? 'усиленный'
        : `раунд ${boss.round + 1} из ${BOSS_ORDER.length}`) +
    (run.active ? '' : ', ' + difficulty().name.toLowerCase());
  $('bossbox').classList.toggle('rage', isEnraged());
  const kit = bossItems().join();
  if ($('bossKit').dataset.kit !== kit) {
    $('bossKit').dataset.kit = kit;
    $('bossKitList').replaceChildren(...bossItems().map(throwableRow));
  }
}

// предмет с описанием; его холст крутит spinRows
export function throwableRow(kind) {
  const canvas = el('canvas');
  canvas.width = canvas.height = SPRITE_SIZE;
  canvas.dataset.kind = kind;
  return infoRow(canvas, THROWABLES[kind].name, THROWABLES[kind].text, 'throwable');
}

export function spinRows(box, time) {
  box.querySelectorAll('canvas[data-kind]').forEach((canvas, i) => {
    const c = canvas.getContext('2d');
    c.clearRect(0, 0, SPRITE_SIZE, SPRITE_SIZE);
    drawSpin(c, canvas.dataset.kind, SPRITE_SIZE / 2, SPRITE_SIZE / 2, SPRITE_SIZE, time / 2600 + i * 0.3);
  });
}

export const BOSS_POSES = {
  windup: [[{ transform: 'none' }, { transform: 'scale(1.12,.84) translateY(8%)' }], WINDUP_MS],
  throw: [
    [{ transform: 'scale(1.12,.84) translateY(8%)' }, { transform: 'scale(.9,1.16)' }, { transform: 'none' }],
    380,
  ],
  hurt: [
    [
      { transform: 'translateX(-9px) rotate(-5deg)', filter: 'brightness(3) saturate(0)' },
      { transform: 'translateX(9px) rotate(5deg)', filter: 'brightness(1.8)' },
      { transform: 'translateX(-5px)' },
      { transform: 'none' },
    ],
    360,
  ],
};

export function bossPose(name) {
  if (boss.dying) return;
  const [frames, duration] = BOSS_POSES[name];
  $('bossSprite').animate(frames, { duration, easing: 'ease-out' });
}

export function showBossNumber(text, color) {
  boss.numbers.push({ text, color, t: 0, dx: random(-30, 30) });
}

export function renderCurses() {
  const active = Object.entries(boss.curses).map(([kind, ms]) => [kind, Math.ceil(ms / 1000)]);
  if (boss.slippery) active.push(['banana', '×' + boss.slippery]);
  if (boss.bombLeft) active.push(['bomb', '×' + boss.bombLeft]);
  const key = active.join();
  if ($('curses').dataset.key === key) return;
  $('curses').dataset.key = key;
  $('curseList').replaceChildren(
    ...active.map(([kind, left]) => {
      const item = el('div', 'curse'),
        canvas = el('canvas');
      canvas.width = canvas.height = SPRITE_SIZE;
      drawSpin(canvas.getContext('2d'), kind, SPRITE_SIZE / 2, SPRITE_SIZE / 2, SPRITE_SIZE, 0.04);
      item.title = THROWABLES[kind].name;
      item.append(canvas, el('b', '', left));
      return item;
    }),
  );
}

// спрайт едет над полем вслед за boss.x
export function placeBoss() {
  if (isBossFight()) $('bossSprite').style.setProperty('--at', boss.x.toFixed(3));
}

// спрайты живут на 12 кадрах в секунду, как в старых играх
export let lastBossFrame = 0;
export function tickBossUi(time) {
  if (time - lastBossFrame < 80) return;
  lastBossFrame = time;
  if (document.body.dataset.screen === 'boss') {
    tickBossScreen(time);
    return;
  }
  if (!isBossFight()) return;
  drawBossSprite($('bossSprite'), boss.key, time, isEnraged());
  renderCurses();
  if ($('bossKit').offsetWidth) spinRows($('bossKitList'), time);
}
