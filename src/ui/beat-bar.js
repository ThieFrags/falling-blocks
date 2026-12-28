/** полоса ритма */
import { $, el, stopAnimations } from '../core/utils';
import { beatInfo, beatLen } from '../features/rhythm';
import { rhythm } from '../core/state';
import { SONG, BARS } from '../data/song';
import { setText } from './hud';
import { HIT_WINDOW } from '../config/rules';

export const MARKERS = 4; // видимых ударов: только что прошедший и три будущих

export function buildBeatBar() {
  for (let i = 0; i < MARKERS * 2; i++) $('beatbar').append(el('i', 'dot'));
}

// какая часть песни играет и что будет дальше
export function showSection() {
  const info = beatInfo(rhythm.beat.n),
    next = SONG[(info.s + 1) % SONG.length];
  setText('beatname', '♪ ' + info.sec.name + (info.bar === BARS - 1 ? ' · дальше: ' + next.name : ''));
}

export function showJudge(text, good) {
  const j = $('judge');
  j.textContent = text;
  j.className = good ? 'good' : 'bad';
  stopAnimations(j);
  j.animate([{ opacity: 1 }, { opacity: 1, offset: 0.6 }, { opacity: 0 }], {
    duration: 700,
    fill: 'forwards',
  });
}

// метки: положение это время до удара, в центре они ровно в момент удара
export function renderBeatBar(now) {
  const q = beatLen(),
    beat = rhythm.beat,
    times = [beat.prev, beat.next],
    dots = $('beatbar').querySelectorAll('.dot');
  for (let k = 0; times.length < MARKERS; k++)
    times.push(times[times.length - 1] + beatInfo(beat.n + k).dur * q);
  times.forEach((time, i) => {
    const x = 50 - ((time - now) / q) * 40,
      visible = x >= 0 && now - time <= HIT_WINDOW;
    [x, 100 - x].forEach((left, side) => {
      const dot = dots[i * 2 + side];
      dot.hidden = !visible;
      dot.style.left = left + '%';
    });
  });
  $('zone').style.width = ((2 * HIT_WINDOW) / q) * 40 + '%';
  const thump = now >= beat.prev && now - beat.prev < 90;
  $('beatbar').classList.toggle('hit', thump);
  $('board').classList.toggle('onbeat', thump);
  renderCountIn(now, q);
}

export function renderCountIn(now, q) {
  const j = $('judge');
  if (now < rhythm.beat.free) {
    stopAnimations(j);
    j.className = 'good';
    j.textContent = 'Приготовься: ' + Math.min(4, Math.ceil((rhythm.beat.free - now) / q));
  } else if (j.textContent.startsWith('Приготовься')) j.textContent = '';
}
