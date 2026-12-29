// «Ритмика»: какие нажатия попадают в такт и что бывает за промах.
import * as fc from 'fast-check';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { RhythmMode } from '../src/domain/types';
import { HIT_WINDOW_MS, RHYTHM_MODES } from '../src/domain/config/modes/rhythm-timing';
import { BARS, BEATS, SONG, hitsBetween } from '../src/domain/content/song';
import { sound } from '../src/domain/ports/ports';
import { game, quiz, rhythm, settings } from '../src/domain/state/state';
import { judge, marksBetween, onBeat, rhythmStart, rhythmTick } from '../src/domain/mechanics/rhythm';
import { delayOf } from '../src/infrastructure/audio/song/calibration';
import { createSilentClock } from '../src/infrastructure/audio/song/song-clock';
import { T, piece, putPiece, startMatch } from './helpers';

const LENGTH = SONG.length * BARS * BEATS; // долей в одном круге песни
const slowest = 60000 / 96;
const fastest = 60000 / 140;

function setSong(pos: number, beat = slowest) {
  vi.mocked(sound.songPosition).mockReturnValue(pos);
  vi.mocked(sound.beatMs).mockReturnValue(beat);
}

function play(mode: RhythmMode) {
  startMatch('rhythm');
  Object.assign(settings, { rhythmMode: mode, audioShift: 0 });
  rhythmStart();
  putPiece(T, 3, 5);
}

describe('песня', () => {
  it('в каждом такте 4 доли, а нот столько же, сколько ударов', () => {
    for (const s of SONG) {
      expect(s.pat.reduce((a, b) => a + b, 0)).toBe(BEATS);
      expect(s.chords).toHaveLength(BARS);
      if (s.lead) expect(s.lead.map(bar => bar.length)).toEqual(Array(BARS).fill(s.pat.length));
    }
  });

  it('удары не теряются и не повторяются на стыке кадров', () => {
    const all = hitsBetween(-1, LENGTH);
    const byFrames: number[] = [];
    for (let at = -1; at < LENGTH; at += 0.037)
      byFrames.push(...hitsBetween(at, Math.min(LENGTH, at + 0.037)));
    expect(byFrames).toEqual(all);
    expect(all[0]).toBe(0);
  });
});

describe('оценка нажатия', () => {
  const at = (ms: number, mode: RhythmMode, beat = slowest) => judge(8 + ms / beat, beat, mode).grade;

  it.each(['soft', 'hard'] as const)('«Точно» и «Хорошо» одинаковы раньше и позже метки, режим %s', mode => {
    for (const side of [-1, 1]) {
      expect(at(side * (HIT_WINDOW_MS.perfect - 1), mode)).toBe('perfect');
      expect(at(side * (HIT_WINDOW_MS.perfect + 1), mode)).toBe('good');
      expect(at(side * (HIT_WINDOW_MS.good - 1), mode)).toBe('good');
      expect(at(side * (HIT_WINDOW_MS.good + 1), mode)).toBe('miss');
    }
  });

  it('между ударами можно действовать только в мягком режиме', () => {
    expect(judge(8.5, slowest, 'soft')).toEqual({ grade: 'perfect', mark: 8.5 });
    expect(judge(8.5, slowest, 'hard').grade).toBe('miss');
  });

  it('между любыми соседними метками есть место для промаха, даже на самом быстром темпе', () => {
    for (const mode of ['soft', 'hard'] as const) {
      const marks = marksBetween(-1, LENGTH, mode);
      for (let i = 1; i < marks.length; i++)
        expect(judge((marks[i - 1] + marks[i]) / 2, fastest, mode).grade).toBe('miss');
    }
  });

  it('засчитывается всегда ближайшая метка', async () => {
    await fc.assert(
      fc.property(
        fc.double({ min: 0, max: LENGTH, noNaN: true }),
        fc.double({ min: fastest, max: slowest, noNaN: true }),
        fc.constantFrom<RhythmMode>('soft', 'hard'),
        (pos, beat, mode) => {
          const { mark, grade } = judge(pos, beat, mode);
          const nearest = Math.min(...marksBetween(pos - 4, pos + 4, mode).map(m => Math.abs(m - pos)));
          expect(Math.abs(mark! - pos)).toBe(nearest);
          expect(grade === 'miss' || nearest * beat <= HIT_WINDOW_MS.good).toBe(true);
        },
      ),
    );
  });
});

describe('мягкий режим', () => {
  beforeEach(() => play('soft'));

  it('фигура падает только после трёх промахов подряд', () => {
    const first = piece();
    setSong(8.25);
    expect(onBeat()).toBe(false);
    expect(onBeat()).toBe(false);
    expect(piece()).toBe(first);
    expect(rhythm.misses).toBe(2);
    expect(onBeat()).toBe(false);
    expect(piece()).not.toBe(first);
    expect(rhythm.misses).toBe(0);
  });

  it('попадание прощает прошлые промахи', () => {
    const first = piece();
    for (const pos of [8.25, 8.25, 8.5, 8.75, 8.75]) {
      setSong(pos);
      onBeat();
    }
    expect(piece()).toBe(first);
  });
});

describe('хардкор', () => {
  beforeEach(() => play('hard'));

  it('первый же промах роняет фигуру, но не две подряд', () => {
    const first = piece();
    setSong(8.5);
    expect(onBeat()).toBe(false);
    const second = piece();
    expect(second).not.toBe(first);
    expect(onBeat()).toBe(false);
    expect(piece()).toBe(second);
  });

  it('очков за попадание вдвое больше, чем в мягком', () => {
    const points = (mode: RhythmMode) => {
      play(mode);
      setSong(8);
      onBeat();
      return game.score;
    };
    expect(points('hard')).toBe(points('soft') * 2);
  });
});

describe('оба режима', () => {
  it.each(Object.keys(RHYTHM_MODES) as RhythmMode[])(
    'комбо растёт один раз за метку, а действовать можно ещё, %s',
    mode => {
      play(mode);
      setSong(8);
      expect([onBeat(), onBeat(), onBeat()]).toEqual([true, true, true]);
      expect(rhythm.combo).toBe(1);
      setSong(9);
      onBeat();
      expect(rhythm.combo).toBe(2);
    },
  );

  it.each(Object.keys(RHYTHM_MODES) as RhythmMode[])('на замке промах не роняет фигуру, %s', mode => {
    play(mode);
    Object.assign(quiz, { locked: true });
    const first = piece();
    setSong(8.25);
    for (let i = 0; i < 5; i++) expect(onBeat()).toBe(false);
    expect(piece()).toBe(first);
    expect(rhythm.combo).toBe(0);
  });

  it('отсчёт ничего не штрафует, а на первый удар можно нажать чуть раньше', () => {
    play('hard');
    const first = piece();
    setSong(-2.5);
    expect(onBeat()).toBe(false);
    expect(piece()).toBe(first);
    setSong(-0.1);
    expect(onBeat()).toBe(true);
  });

  it('оценивается время нажатия, а не время обработки', () => {
    play('hard');
    vi.mocked(sound.beatMs).mockReturnValue(slowest);
    const now = performance.now();
    // метка была 100 мс назад, тогда и нажали, а код добрался до клавиши только сейчас
    vi.mocked(sound.songPosition).mockImplementation(ms => 8 + (ms - (now - 100)) / slowest);
    expect(onBeat(now - 100)).toBe(true);
    expect(rhythm.combo).toBe(1);
  });

  it('фигура шагает на клетку в удар и не догоняет пропущенное', () => {
    play('soft');
    const steps = (from: number, to: number) => {
      setSong(from);
      rhythmTick(16);
      const before = piece().y;
      setSong(to);
      rhythmTick(16);
      return piece().y - before;
    };
    expect(steps(0.9, 1.01)).toBe(1);
    expect(steps(1.4, 1.6)).toBe(0);
    expect(steps(2.5, 9.5)).toBe(0); // вкладка замерла на семь ударов
  });
});

describe('часы без звука', () => {
  it('темп меняется только на границе такта и без скачка', () => {
    let now = 0;
    const spy = vi.spyOn(performance, 'now').mockImplementation(() => now);
    const clock = createSilentClock();
    clock.start(0, 120); // доля 500 мс, такт отсчёта
    expect(clock.position(0)).toBe(-4);
    now = 16;
    expect(clock.position(16)).toBeCloseTo(-3.968);
    clock.setTempo(60);
    let before = -4;
    for (now = 32; now < 8000; now += 16) {
      const pos = clock.position(now);
      expect(pos).toBeGreaterThanOrEqual(before);
      expect(pos - before).toBeLessThan(0.07);
      before = pos;
    }
    // такт отсчёта занял 2 с, дальше доля длится секунду
    expect(clock.position(7000)).toBeCloseTo(5, 5);
    spy.mockRestore();
  });
});

describe('настройка на слух', () => {
  it('берёт середину опозданий и не портится от пары промахов', () => {
    expect(delayOf([80, 85, 78, 90, 82, 79, 84, 81, 240, -200])).toBe(80);
  });
  it('не верит нажатиям вразнобой и слишком редким', () => {
    expect(delayOf([80, 80, 80])).toBe(null);
    expect(delayOf([-240, 200, -100, 150, 20, -180, 230, 90, -60, 170])).toBe(null);
  });
});

describe('ускорение за пропущенный вопрос', () => {
  // сколько клеток фигура пролетит за часть песни
  function cells(part: number, hasteLeft: number) {
    play('soft');
    putPiece(T, 3, 0);
    const start = part * BARS * BEATS;
    Object.assign(rhythm, { seen: start - 0.01, lastFall: start - 1 });
    let fallen = 0;
    for (let at = start; at < start + BARS * BEATS; at += 0.026) {
      Object.assign(quiz, { hasteLeft, locked: false });
      setSong(at);
      const { y } = piece();
      rhythmTick(16);
      fallen += piece().y - y;
      piece().y = 0; // чтобы не долетела до дна
    }
    return fallen;
  }

  it.each(SONG.map((s, i) => [s.name, i] as const))(
    'в части «%s» шагов больше примерно в 1,3 раза',
    (_, i) => {
      const usual = cells(i, 0);
      expect(cells(i, 15000) - usual).toBe(BARS);
      expect((usual + BARS) / usual).toBeGreaterThanOrEqual(1.25);
      expect((usual + BARS) / usual).toBeLessThanOrEqual(1.34);
    },
  );
});
