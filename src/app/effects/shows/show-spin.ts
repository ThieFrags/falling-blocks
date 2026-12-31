/** стрелка UPGRADER: сама крутится в CSS, здесь её время и щелчки */
import type { Show } from '../../canvas/field/fx';
import { reducedMotion } from '../../common/dom';
import { speaker } from '../../common/speaker';
import { startShow } from './shows';
import type { Brush } from '../../canvas/pixi/brush';

const CLICKS = 56, // щелчков за всё вращение
  WINDUP_SHARE = 0.1, // сколько времени стрелка отходит назад, как в @keyframes upg-spin
  STILL_MS = 400; // без анимаций: только короткая пауза перед итогом

export function spinShow(ms: number, next: () => void) {
  startShow('spin', reducedMotion() ? STILL_MS : ms, 0, null, { clicks: 0 }, true).onEnd = next;
}

// та же кривая, что у .upg-needle: замах, рывок, и к концу всё медленнее
export function tickSpin(_c: Brush, show: Show<'spin'>) {
  const t = Math.min(1, show.t / show.dur),
    run = Math.max(0, (t - WINDUP_SHARE) / (1 - WINDUP_SHARE));
  const clicks = Math.floor(CLICKS * (1 - (1 - run) ** 4));
  if (clicks > show.data.clicks) speaker.play('tick');
  show.data.clicks = clicks;
}
