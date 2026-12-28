/** такт, оценка нажатий, падение под музыку */
import { game, settings, audio, rhythm, quiz } from '../core/state';
import { SONG_BEATS, SONG, BARS } from '../data/song';
import { playHit } from '../audio/tracks';
import { PACKS } from '../data/packs';
import { showSection, showJudge, renderBeatBar } from '../ui/beat-bar';
import { HIT_WINDOW } from '../config/rules';
import { isLocked } from './quiz';
import { slamPiece, stepDown } from '../engine/board';
import { drawGame } from '../render/board';
import { flashScreen, isFrozen } from '../fx/shows';
import { collides } from '../engine/pieces';

// длина одной доли в мс
export const beatLen = () => 60000 / Math.min(140, 96 + (game.level - 1) * 4);

// что за удар номер n
export function beatInfo(n) {
  const cycle = Math.floor(n / SONG_BEATS);
  let m = n % SONG_BEATS,
    s = 0;
  while (m >= SONG[s].pat.length * BARS) {
    m -= SONG[s].pat.length * BARS;
    s++;
  }
  const sec = SONG[s],
    j = m % sec.pat.length,
    bar = Math.floor(m / sec.pat.length);
  return {
    s,
    sec,
    j,
    bar,
    m,
    cycle,
    dur: sec.pat[j],
    pos: sec.pat.slice(0, j).reduce((a, b) => a + b, 0),
  };
}

// часы: картинку и оценку нажатий считаем по тому, что сейчас слышно
export const beatNow = () => performance.now() - settings.audioShift;

// в какой момент по часам звука запланировать удар, чтобы он прозвучал в момент ms
export function audioAt(ms) {
  const ts = audio.ctx.getOutputTimestamp?.();
  const est =
    ts && ts.contextTime > 0
      ? ts.contextTime - ts.performanceTime / 1000
      : audio.ctx.currentTime -
        (audio.ctx.outputLatency || audio.ctx.baseLatency || 0) -
        performance.now() / 1000;
  if (rhythm.clockOffset === null || Math.abs(est - rhythm.clockOffset) > 0.04) rhythm.clockOffset = est;
  else rhythm.clockOffset += (est - rhythm.clockOffset) * 0.1; // без дрожания
  return rhythm.clockOffset + ms / 1000;
}

export function playBeat() {
  if (!audio.ctx || !settings.music) return;
  const t = audioAt(rhythm.beat.next);
  if (t > audio.ctx.currentTime - 0.02)
    playHit(Math.max(t, audio.ctx.currentTime), beatLen() / 1000, beatInfo(rhythm.beat.n));
}

export const isRhythm = () => !!PACKS[game.pack].rhythm;

// отсчёт: первые 4 доли ничего не штрафуется
export function rhythmStart() {
  if (!isRhythm()) return;
  const q = beatLen(),
    first = beatNow() + 300;
  rhythm.clockOffset = null;
  rhythm.beat = {
    prev: first - q,
    next: first,
    n: rhythm.songBeat,
    free: first + q * 3.5,
    mute: 0,
    rest: 0,
    lastFall: 0,
    lockAt: 0,
  };
  showSection();
  playBeat();
}

// можно ли сейчас действовать; мимо ритма фигура падает как есть
export function onBeat() {
  const now = beatNow();
  if (!rhythm.beat || now < rhythm.beat.free || now < rhythm.beat.mute) return false;
  if (Math.min(Math.abs(now - rhythm.beat.prev), Math.abs(rhythm.beat.next - now)) <= HIT_WINDOW) {
    rhythm.combo++;
    game.score += Math.min(rhythm.combo, 20);
    showJudge('В ритм ×' + rhythm.combo, true);
    return true;
  }
  rhythm.combo = 0;
  showJudge('Мимо ритма!', false);
  rhythm.beat.mute = now + beatLen() * 0.8; // чтобы одна ошибка не роняла сразу две фигуры
  if (isLocked()) return false; // на замке промах не роняет: иначе так можно обойти вопрос
  slamPiece();
  drawGame();
  flashScreen(0.45, 300);
  return false;
}

export function rhythmTick(dt) {
  if (!rhythm.beat || !['play', 'aim', 'quiz'].includes(game.state)) return;
  const now = beatNow();
  if (now - rhythm.beat.next > 1000) {
    rhythmStart(); // сильно отстали: считаем заново
    return;
  }
  const q = beatLen(),
    landed = () => collides(game.piece.m, game.piece.x, game.piece.y + 1),
    still = isFrozen();
  // на вопросе лежащая фигура ждёт 5 секунд
  if (game.state === 'quiz' && landed() && !still) {
    rhythm.beat.rest += dt;
    if (rhythm.beat.rest >= 5000) {
      rhythm.beat.rest = 0;
      stepDown();
      drawGame();
    }
  } else rhythm.beat.rest = 0;
  if (now >= rhythm.beat.next) {
    const at = rhythm.beat.next,
      gap = beatInfo(rhythm.beat.n).dur * q;
    rhythm.beat.prev = at;
    rhythm.beat.next = at + gap;
    rhythm.beat.n++;
    rhythm.songBeat = rhythm.beat.n;
    // фигура шагает ровно в удар, примерно по клетке за долю; на вопросе и при замедлении вдвое реже
    const slow = game.state === 'quiz' || quiz.slowLeft > 0;
    if (
      game.state !== 'aim' &&
      !still &&
      at >= rhythm.beat.free &&
      at - rhythm.beat.lastFall >= q * (slow ? 1.9 : 0.9)
    ) {
      rhythm.beat.lastFall = at;
      if (!landed()) {
        stepDown();
        drawGame();
      } else if (game.state === 'play') rhythm.beat.lockAt = at + Math.max(HIT_WINDOW + 15, gap / 2); // фиксируем уже после окна нажатия
    }
    showSection();
    playBeat();
  }
  if (rhythm.beat.lockAt && now >= rhythm.beat.lockAt) {
    rhythm.beat.lockAt = 0;
    if (game.state === 'play' && !still && landed()) {
      stepDown();
      drawGame();
    }
  }
  renderBeatBar(now);
}
