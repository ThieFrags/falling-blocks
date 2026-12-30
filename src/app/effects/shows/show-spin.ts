/** стрелка UPGRADER: сама крутится в CSS, здесь её время и щелчки */
import type { Show } from '../../canvas/field/fx';
import { reducedMotion } from '../../common/dom';
import { speaker } from '../../common/speaker';
import { startShow } from './shows';

const CLICKS = 40, // щелчков за всё вращение
  STILL_MS = 400; // без анимаций: только короткая пауза перед итогом

export function spinShow(ms: number, next: () => void) {
  startShow('spin', reducedMotion() ? STILL_MS : ms, 0, null, { clicks: 0 }, true).onEnd = next;
}

// та же кривая, что у .upg-needle: сначала быстро, к концу всё медленнее
export function tickSpin(_c: CanvasRenderingContext2D, show: Show<'spin'>) {
  const clicks = Math.floor(CLICKS * (1 - (1 - Math.min(1, show.t / show.dur)) ** 3));
  if (clicks > show.data.clicks) speaker.play('tick');
  show.data.clicks = clicks;
}
