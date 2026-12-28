/** ритм-паки: оценка нажатий и падение под музыку */
import type { RhythmMode } from '../types';
import { COMBO_LAYERS, HIT_GOOD, HIT_PERFECT, HIT_SHARE, RHYTHM_MODES } from '../config/rules';
import { BEATS, hitsBetween } from '../content/song';
import { emit } from '../events/events';
import { clock, sound } from '../ports/ports';
import { game, quiz, rhythm, settings } from '../state/state';
import { isFrozen } from '../rules/frozen';
import { isLocked } from '../rules/quiz';
import { isRhythm, rhythmMode } from '../rules/rhythm';
import { isLanded } from '../engine/landing';
import { slamPiece, stepDown } from '../engine/lock';

export type Grade = 'perfect' | 'good' | 'miss';

// темп растёт с уровнем
export const tempo = () => Math.min(140, 96 + (game.level - 1) * 4);

// метки, на которых можно действовать: в мягком режиме каждая восьмая, в хардкоре только удары
export function marksBetween(from: number, to: number, mode: RhythmMode) {
  if (mode === 'hard') return hitsBetween(from, to);
  const list: number[] = [];
  for (let n = Math.max(0, Math.floor(from * 2) + 1); n / 2 <= to; n++) list.push(n / 2);
  return list;
}

// окно «Хорошо» с той стороны, где ближайшая соседняя метка в gap долях
export const goodWindow = (gap: number, beat: number) => Math.min(HIT_GOOD, gap * HIT_SHARE * beat);

// pos: место в песне, beat: длина доли в мс
export function judge(pos: number, beat: number, mode: RhythmMode): { grade: Grade; mark: number | null } {
  const marks = marksBetween(pos - 3, pos + 3, mode);
  if (!marks.length) return { grade: 'miss', mark: null };
  const mark = marks.reduce((a, b) => (Math.abs(b - pos) < Math.abs(a - pos) ? b : a));
  const neighbour = marks[marks.indexOf(mark) + (pos < mark ? -1 : 1)];
  const away = Math.abs(pos - mark) * beat;
  if (away > goodWindow(neighbour === undefined ? BEATS : Math.abs(neighbour - mark), beat))
    return { grade: 'miss', mark };
  return { grade: away <= HIT_PERFECT ? 'perfect' : 'good', mark };
}

// Можно ли сейчас действовать. at: когда нажали клавишу (event.timeStamp), а не когда до неё дошёл код.
export function onBeat(at?: number) {
  const now = clock.now();
  const pressed = at !== undefined && at <= now && now - at < 500 ? at : now;
  const pos = sound.songPosition(pressed - settings.audioShift);
  if (pos === null || pos < rhythm.mute) return false;
  const beat = sound.beatMs();
  if (pos < rhythm.bar * BEATS - HIT_GOOD / beat) return false; // отсчёт ничего не штрафует

  const rules = RHYTHM_MODES[rhythmMode()];
  const { grade, mark } = judge(pos, beat, rhythmMode());
  if (grade !== 'miss') {
    rhythm.misses = 0;
    // за одну метку можно и сдвинуть, и повернуть, но комбо растёт один раз
    if (mark === rhythm.scored) return true;
    rhythm.scored = mark;
    rhythm.combo++;
    game.score += Math.min(rhythm.combo, 20) * rules.score * (grade === 'perfect' ? 2 : 1);
    emit('judge', { text: (grade === 'perfect' ? 'Точно! ×' : 'Хорошо ×') + rhythm.combo, good: true });
    return true;
  }

  rhythm.combo = 0;
  // на замке промах не роняет: иначе так можно обойти вопрос
  if (isLocked()) {
    emit('judge', { text: 'Мимо ритма!', good: false });
    return false;
  }
  rhythm.misses++;
  const left = rules.misses - rhythm.misses;
  emit('judge', { text: left ? 'Мимо! До падения: ' + left : 'Мимо ритма!', good: false });
  if (left) return false;
  rhythm.misses = 0;
  rhythm.mute = pos + 0.8; // чтобы одна ошибка не роняла сразу две фигуры
  slamPiece();
  emit('rhythmDropped');
  return false;
}

// песня тяжёлая: загружаем, как только выбран ритм-пак, чтобы к старту она была готова
export function rhythmLoad() {
  sound.loadSong();
}

// начало партии или продолжение после паузы: такт отсчёта, потом песня с начала такта
export function rhythmStart() {
  if (!isRhythm()) return;
  const start = rhythm.bar * BEATS;
  Object.assign(rhythm, {
    pos: null,
    scored: null,
    seen: start - 0.01,
    lastFall: start - 1,
    lockAt: null,
    mute: start - BEATS,
    rest: 0,
  });
  sound.startSong(rhythm.bar, tempo());
}

export function rhythmStop() {
  sound.stopSong();
  if (rhythm.pos !== null) rhythm.bar = Math.max(rhythm.bar, Math.floor(rhythm.pos / BEATS));
  rhythm.pos = null;
}

// фигура шагает ровно в удар, примерно по клетке за долю; на вопросе и при замедлении вдвое реже
function fallOnHit(hit: number) {
  const slow = game.state === 'quiz' || quiz.slowLeft > 0;
  if (game.state === 'aim' || isFrozen() || hit - rhythm.lastFall < (slow ? 1.9 : 0.9)) return;
  rhythm.lastFall = hit;
  if (!isLanded()) stepDown();
  // лежит: закрепляем посередине между метками, когда нажать в такт уже нельзя
  else if (game.state === 'play') {
    const next = hitsBetween(hit, hit + 2)[0];
    rhythm.lockAt = hit + (rhythmMode() === 'soft' ? 0.75 : (next - hit) / 2);
  }
}

export function rhythmTick(dt: number) {
  if (!['play', 'aim', 'quiz'].includes(game.state)) return;
  sound.updateSong(tempo(), COMBO_LAYERS.filter(n => rhythm.combo >= n).length);
  const pos = sound.songPosition(clock.now() - settings.audioShift);
  rhythm.pos = pos;
  if (pos === null) return;

  // на вопросе лежащая фигура ждёт 5 секунд
  if (game.state === 'quiz' && isLanded() && !isFrozen()) {
    rhythm.rest += dt;
    if (rhythm.rest >= 5000) {
      rhythm.rest = 0;
      stepDown();
    }
  } else rhythm.rest = 0;

  // вкладка надолго замерла: пропущенные удары не догоняем
  if (pos - rhythm.seen > 1) rhythm.seen = pos - 0.01;
  for (const hit of hitsBetween(rhythm.seen, pos)) fallOnHit(hit);
  rhythm.seen = Math.max(rhythm.seen, pos);

  if (rhythm.lockAt !== null && pos >= rhythm.lockAt) {
    rhythm.lockAt = null;
    if (game.state === 'play' && !isFrozen() && isLanded()) stepDown();
  }
}
