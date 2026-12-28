/** ярость */
import type { Point } from '../types';
import { hasRelic, perk } from './perks';
import { FURY } from '../config/rules';
import { run, audio, game } from '../core/state';
import { showBonus } from '../ui/messages';
import { keysOf } from '../ui/settings';
import { tone } from '../audio/synth';
import { isFrozen, flashScreen, shakeScreen } from '../fx/shows';
import { bigBoom, blast } from '../audio/effects';
import { blockFx } from '../fx/show-run';
import { cellsFx } from '../fx/particles';
import { removeCells } from '../engine/board';
import { damageBoss } from './boss';

// Ярость (только в забеге): копится от рядов и взрывов, а потом каждая фигура взрывается при падении.
export const furyLength = () => (hasRelic('berserk') ? FURY.relicMs : FURY.ms);

export function resetFury() {
  run.fury = 0;
  run.furyLeft = 0;
}

export function gainFury(points: number) {
  if (!run.active || run.furyLeft > 0) return;
  const before = run.fury;
  run.fury = Math.min(100, run.fury + points * FURY.gain * (1 + 0.35 * perk('temper')));
  if (before < 100 && run.fury === 100) {
    showBonus('Ярость готова: ' + keysOf('fury'));
    if (audio.ctx) tone(audio.ctx.currentTime, 200, 'sawtooth', 0.4, 0.5, 900, audio.sfxBus);
  }
}

export function useFury() {
  if (game.state !== 'play' || isFrozen() || run.fury < 100 || run.furyLeft > 0) return;
  run.furyLeft = furyLength();
  showBonus('ЯРОСТЬ!');
  flashScreen(0.5, 500);
  shakeScreen(400, 10);
  bigBoom();
}

export function tickFury(dt: number) {
  if (run.furyLeft <= 0) return;
  run.furyLeft = Math.max(0, run.furyLeft - dt);
  run.fury = (run.furyLeft / furyLength()) * 100;
}

// фигура взрывается вместе со всеми клетками вокруг
export function furyBlast() {
  const p = game.piece,
    area = new Map<number, Point>();
  p.m.forEach((r, j) =>
    r.forEach((v, i) => {
      if (!v) return;
      for (let b = -1; b <= 1; b++)
        for (let a = -1; a <= 1; a++) {
          const x = p.x + i + a,
            y = p.y + j + b;
          if (x >= 0 && x < 10 && y >= 0 && y < 20) area.set(y * 10 + x, [x, y]);
        }
    }),
  );
  const broken = [...area.values()].filter(([x, y]) => game.grid[y][x]);
  blockFx(p.x + p.m[0].length / 2, p.y + p.m.length / 2, 2.4);
  cellsFx(broken);
  removeCells(broken);
  game.score += broken.length * 10 * game.level;
  damageBoss(broken.length * 1.5);
  run.smashed += broken.length;
  blast(1);
}
