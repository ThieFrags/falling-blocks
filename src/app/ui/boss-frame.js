/** анимация боссов в окнах */
import { boss } from '../../domain/state/state';
import { isBossFight, isEnraged } from '../../domain/rules/boss';
import { $ } from '../common/dom';
import { drawBossSprite } from '../canvas/boss-sprites';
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
