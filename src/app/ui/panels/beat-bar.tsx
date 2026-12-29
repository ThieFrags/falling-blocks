/** полоса ритма */
import { useLayoutEffect, useRef } from 'react';
import { HIT_WINDOW_MS, RHYTHM_MODES } from '../../../domain/config/modes/rhythm-timing';
import { BARS, BEATS, SONG, barInfo, hitsBetween } from '../../../domain/content/song';
import { sound } from '../../../domain/ports/ports';
import { rhythm } from '../../../domain/state/state';
import { isRhythm, rhythmMode } from '../../../domain/rules/rhythm';
import { goodWindow, marksBetween } from '../../../domain/mechanics/rhythm';
import { speaker } from '../../common/speaker';
import { useGameState } from '../hooks/use-game-state';
import { useFrame } from '../hooks/use-paint';
import { uiState } from '../state';

const MARKERS = 6; // столько меток одновременно помещается на полосе
const AHEAD = 1.25; // на сколько долей вперёд видно
const HIT_FLASH_MS = 90; // сколько светится полоса после удара
const JUST_BEFORE = 0.01; // долей: чтобы первый удар такта тоже попал
const WIDTH = 40; // процентов полосы на одну долю

export function BeatBar() {
  const isShown = useGameState(isRhythm);
  return (
    isShown && (
      <div id="beatbox">
        <Track />
        <div id="beatfoot">
          <Section />
          <Misses />
          <Judge />
        </div>
      </div>
    )
  );
}

// удар прозвучал только что: полоса и рамка поля вспыхивают
export function isOnHit() {
  const { pos, bar } = rhythm;
  if (pos === null) return false;
  return (
    hitsBetween(Math.max(pos - HIT_FLASH_MS / sound.beatMs(), bar * BEATS - JUST_BEFORE), pos).length > 0
  );
}

// Метки: положение это доли до удара, в центре они ровно в момент удара.
// Едут каждый кадр, поэтому двигаем сами элементы, без React.
function Track() {
  const isHit = useGameState(isOnHit);
  const zone = useRef<HTMLElement>(null);
  const dots = useRef<(HTMLElement | null)[]>([]);
  useFrame(() => {
    const { pos, bar } = rhythm;
    if (pos === null) return; // на паузе всё замирает
    const beat = sound.beatMs();
    const gap = rhythmMode() === 'soft' ? 0.5 : 1;
    zone.current!.style.width = ((2 * goodWindow(gap, beat)) / beat) * WIDTH + '%';
    const from = Math.max(pos - HIT_WINDOW_MS.good / beat, bar * BEATS - JUST_BEFORE);
    const marks = marksBetween(from, pos + AHEAD, rhythmMode());
    const hits = new Set(hitsBetween(pos - 1, pos + AHEAD));
    dots.current.forEach((dot, i) => {
      if (!dot) return;
      const mark = marks[i >> 1];
      dot.hidden = mark === undefined;
      if (dot.hidden) return;
      const x = 50 - (mark - pos) * WIDTH;
      dot.style.left = (i % 2 ? 100 - x : x) + '%';
      dot.classList.toggle('half', !hits.has(mark)); // восьмая между ударами: мельче
    });
  });
  return (
    <div id="beatbar" className={isHit ? 'hit' : undefined}>
      <i id="zone" ref={zone} />
      <i id="mid" />
      {Array.from({ length: MARKERS * 2 }, (_, i) => (
        <i
          key={i}
          className="dot"
          ref={dot => {
            dots.current[i] = dot;
          }}
        />
      ))}
    </div>
  );
}

const SILENT = {
  failed: 'Песня не загрузилась: обнови страницу',
  off: 'Музыка выключена: включи её в настройках, вкладка «Звук»',
};

// какая часть песни играет и что будет дальше, а если тихо, то почему
function Section() {
  const problem = useGameState(() => speaker.whySilent());
  const name = useGameState(sectionName);
  return (
    <div id="beatname" className={problem ? 'silent' : undefined}>
      {problem ? SILENT[problem] : name}
    </div>
  );
}

function sectionName() {
  const place = rhythm.pos === null ? rhythm.bar : Math.floor(rhythm.pos / BEATS);
  const { section, index, bar } = barInfo(Math.max(0, place));
  const next = SONG[(index + 1) % SONG.length];
  return '♪ ' + section.name + (bar === BARS - 1 ? ' · дальше: ' + next.name : '');
}

const VERDICT_MS = 700; // «Точно», «Мимо»
const FADE = [{ opacity: 1 }, { opacity: 1, offset: 0.6 }, { opacity: 0 }];

// Оценка нажатия, а перед песней отсчёт. Ложится поверх названия части: сразу под меткой, на которую смотрит игрок.
function Judge() {
  const verdict = useGameState(() => uiState.verdict);
  const left = useGameState(beatsToStart);
  const box = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (left || !verdict) return;
    const fade = box.current!.animate(FADE, { duration: VERDICT_MS, fill: 'forwards' });
    return () => fade.cancel();
  }, [left, verdict]);

  return (
    <div id="judge" role="status" className={left || verdict?.good ? 'good' : 'bad'} ref={box}>
      {left ? 'Приготовься: ' + left : verdict?.text}
    </div>
  );
}

function beatsToStart() {
  if (rhythm.pos === null) return 0;
  return Math.min(BEATS, Math.max(0, Math.ceil(rhythm.bar * BEATS - rhythm.pos)));
}

// промахи подряд, только в мягком режиме
function Misses() {
  const isSoft = useGameState(() => rhythmMode() === 'soft');
  const misses = useGameState(() => rhythm.misses);
  return (
    isSoft && (
      <div id="beatmiss" title="Промахи подряд" aria-hidden="true">
        {Array.from({ length: RHYTHM_MODES.soft.misses }, (_, i) => (
          <i key={i} className={i < misses ? 'on' : undefined} />
        ))}
      </div>
    )
  );
}
