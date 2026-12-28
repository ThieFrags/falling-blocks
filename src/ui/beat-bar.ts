/** полоса ритма */
import { $, el, stopAnimations } from '../core/utils';
import { rhythm } from '../core/state';
import { HIT_GOOD, RHYTHM_MODES } from '../config/rules';
import { barInfo, BARS, BEATS, hitsBetween, SONG } from '../data/song';
import { whySilent } from '../audio/song-player';
import { goodWindow, marksBetween, rhythmMode } from '../features/rhythm';
import { setText } from './hud';

const MARKERS = 6; // столько меток одновременно помещается на полосе
const AHEAD = 1.25; // на сколько долей вперёд видно
const WIDTH = 40; // процентов полосы на одну долю

const byId = (id: string) => $(id) as HTMLElement;

export function buildBeatBar() {
  for (let i = 0; i < MARKERS * 2; i++) byId('beatbar').append(el('i', 'dot'));
  for (let i = 0; i < RHYTHM_MODES.soft.misses; i++) byId('beatmiss').append(el('i'));
}

const SILENT = {
  failed: 'Песня не загрузилась: обнови страницу',
  off: 'Музыка выключена: включи её в настройках, вкладка «Звук»',
};

// какая часть песни играет и что будет дальше, а если тихо, то почему
function showSection(pos: number) {
  const problem = whySilent();
  byId('beatname').classList.toggle('silent', !!problem);
  if (problem) return setText('beatname', SILENT[problem]);
  const { section, index, bar } = barInfo(Math.max(0, Math.floor(pos / BEATS)));
  const next = SONG[(index + 1) % SONG.length];
  setText('beatname', '♪ ' + section.name + (bar === BARS - 1 ? ' · дальше: ' + next.name : ''));
}

export function showJudge(text: string, good: boolean) {
  const j = byId('judge');
  j.textContent = text;
  j.className = good ? 'good' : 'bad';
  stopAnimations(j);
  j.animate([{ opacity: 1 }, { opacity: 1, offset: 0.6 }, { opacity: 0 }], { duration: 700, fill: 'forwards' });
}

// Метки: положение это доли до удара, в центре они ровно в момент удара. pos: место в песне, beat: доля в мс.
export function renderBeatBar(pos: number, beat: number) {
  const mode = rhythmMode();
  const start = rhythm.bar * BEATS;
  const marks = marksBetween(Math.max(pos - HIT_GOOD / beat, start - 0.01), pos + AHEAD, mode);
  const hits = new Set(hitsBetween(pos - 1, pos + AHEAD));
  byId('beatbar')
    .querySelectorAll<HTMLElement>('.dot')
    .forEach((dot, i) => {
      const mark = marks[i >> 1];
      dot.hidden = mark === undefined;
      if (dot.hidden) return;
      const x = 50 - (mark - pos) * WIDTH;
      dot.style.left = (i % 2 ? 100 - x : x) + '%';
      dot.classList.toggle('half', !hits.has(mark)); // восьмая между ударами: мельче
    });
  const gap = mode === 'soft' ? 0.5 : 1;
  byId('zone').style.width = ((2 * goodWindow(gap, beat)) / beat) * WIDTH + '%';

  const thump = hitsBetween(Math.max(pos - 90 / beat, start - 0.01), pos).length > 0;
  byId('beatbar').classList.toggle('hit', thump);
  byId('board').classList.toggle('onbeat', thump);

  byId('beatmiss').hidden = mode !== 'soft';
  [...byId('beatmiss').children].forEach((pip, i) => pip.classList.toggle('on', i < rhythm.misses));
  showSection(pos);
  renderCountIn(start - pos);
}

// left: сколько долей до начала песни
function renderCountIn(left: number) {
  const j = byId('judge');
  if (left > 0) {
    stopAnimations(j);
    j.className = 'good';
    j.textContent = 'Приготовься: ' + Math.min(BEATS, Math.ceil(left));
  } else if (j.textContent?.startsWith('Приготовься')) j.textContent = '';
}
