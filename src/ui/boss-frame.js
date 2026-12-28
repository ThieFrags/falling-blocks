/** анимация боссов в окнах */
import { boss } from '../core/state';
import { isBossFight, isEnraged } from '../rules/boss';
import { drawBossSprite } from '../render/boss-sprites';
import { $ } from '../render/dom';
import { renderCurses, spinRows } from './boss-panel';
import { tickBossScreen } from './boss-screen';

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
