/** Архитектор: фон, табличка с планом, обломки и надписи */
import type { Outlook } from '../../../../domain/mechanics/legends/architect/architect-outlook';
import type { ArchitectBattle } from '../../../../domain/mechanics/legends/architect/architect-works';
import { DISPLAY_FONT } from '../../../common/fonts';
import { type Motions, easeIn, easeOut, mix, motionsOf, portion, progressOf, pulse } from '../motion';
import { FIELD, VIEW, WORK_COLORS, WORK_NAMES } from './architect-layout';
import { type Chunk, GOLD, HEAD } from './architect-moments';

type Canvas = CanvasRenderingContext2D;

export function drawBackdrop(c: Canvas, battle: ArchitectBattle) {
  const isRebuilt = battle.phase > 0;
  c.fillStyle = isRebuilt ? '#17205a' : '#0f2350';
  c.fillRect(0, 0, VIEW.width, VIEW.height);
  c.fillStyle = '#ffffff0a';
  for (let x = 6; x < VIEW.width; x += 15) c.fillRect(x, 0, 1, VIEW.height);
  for (let y = 5; y < VIEW.height; y += 15) c.fillRect(0, y, VIEW.width, 1);
  c.fillStyle = '#ffffff14';
  for (let x = 6; x < VIEW.width; x += 75) c.fillRect(x, 0, 1, VIEW.height);
  for (let y = 5; y < VIEW.height; y += 75) c.fillRect(0, y, VIEW.width, 1);
  c.fillStyle = '#0a1736';
  c.fillRect(0, FIELD.y + FIELD.height, VIEW.width, 20);
  c.fillStyle = '#dff0ff';
  c.fillRect(0, FIELD.y + FIELD.height, VIEW.width, 2);
  c.strokeStyle = '#dff0ff';
  c.lineWidth = 2;
  c.strokeRect(FIELD.x - 2, FIELD.y - 2, FIELD.width + 4, FIELD.height + 4);
}

// Табличка: что объявлено, через сколько укладок и сколько рядов соберётся
export function drawCard(c: Canvas, battle: ArchitectBattle, seen: Outlook | null) {
  if (battle.status !== 'play' || !battle.plan.length) return;
  const height = 14 + battle.plan.length * 24;
  c.fillStyle = '#120c16';
  c.fillRect(352, 10, 300, height + 4);
  c.fillStyle = '#1c489f';
  c.fillRect(354, 12, 296, height);
  c.fillStyle = '#6fa8ff';
  c.fillRect(354, 12, 296, 2);
  c.textBaseline = 'middle';
  c.font = `13px ${DISPLAY_FONT}`;
  battle.plan.forEach(({ work, locks, notice }, i) => {
    const y = 32 + i * 24,
      side = work.kind === 'bridge' ? work.dx : work.kind === 'shift' ? work.section.dx : 0;
    c.textAlign = 'left';
    c.fillStyle = WORK_COLORS[work.kind];
    c.fillText(WORK_NAMES[work.kind] + (side ? (side > 0 ? ' >>' : ' <<') : ''), 366, y);
    for (let n = 0; n < notice; n++) {
      c.globalAlpha = n < locks ? 1 : 0.2;
      c.fillRect(486 + n * 10, y - 8, 5, 14);
    }
    c.globalAlpha = 1;
    if (!seen?.works.includes(work) || !seen.lines || seen.works.at(-1) !== work) return;
    c.textAlign = 'right';
    c.fillStyle = '#ffd23f';
    c.fillText(`РЯДЫ ${seen.lines}`, 642, y);
  });
}

export function drawChunks(c: Canvas, motions: Motions) {
  for (const { t, ms, data } of motionsOf<Chunk>(motions, 'chunk')) {
    const k = t / ms;
    for (let i = 0; i < 6; i++) {
      const late = portion(k, i * 0.05, 0.75 + i * 0.05),
        x = mix(data.from[0] + (i - 3) * 34, HEAD[0], easeIn(late)),
        y = mix(data.from[1], HEAD[1], late) - pulse(late) * (60 + i * 9),
        size = 14 - i;
      c.fillStyle = '#120c16';
      c.fillRect(x - size / 2 - 2, y - size / 2 - 2, size + 4, size + 4);
      c.fillStyle = GOLD[i % GOLD.length];
      c.fillRect(x - size / 2, y - size / 2, size, size);
    }
  }
}

export function drawWords(c: Canvas, battle: ArchitectBattle, motions: Motions) {
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.lineWidth = 8;
  c.strokeStyle = '#120c16';
  for (const { t, ms, data } of motionsOf<{ wave: number; lines: number }>(motions, 'wave')) {
    const k = t / ms;
    c.save();
    c.globalAlpha = Math.min(1, (1 - k) * 3);
    c.translate(FIELD.x + FIELD.width / 2, 150 - 26 * easeOut(k));
    const size = 1 + 0.5 * (1 - easeOut(portion(k, 0, 0.25)));
    c.scale(size, size);
    c.font = `${20 + data.wave * 4}px ${DISPLAY_FONT}`;
    c.fillStyle = data.wave > 1 ? '#ff9a3c' : '#ffd23f';
    c.strokeText(`ВОЛНА ${data.wave}`, 0, 0);
    c.fillText(`ВОЛНА ${data.wave}`, 0, 0);
    c.restore();
  }
  const lost = progressOf(motions, 'lost') ?? (battle.status === 'lost' ? 1 : null);
  if (lost === null || lost < 0.72) return;
  const slam = easeIn(1 - portion(lost, 0.72, 0.82));
  c.save();
  c.translate(FIELD.x + FIELD.width / 2, 300);
  c.rotate(-0.22);
  c.scale(1 + slam * 2, 1 + slam * 2);
  c.globalAlpha = 1 - slam * 0.7;
  c.font = `26px ${DISPLAY_FONT}`;
  c.fillStyle = '#120c16e0';
  c.fillRect(-128, -32, 256, 64);
  c.strokeStyle = '#ff5a3c';
  c.lineWidth = 5;
  c.strokeRect(-122, -26, 244, 52);
  c.fillStyle = '#ff5a3c';
  c.fillText('ПОД СНОС', 2, 2);
  c.restore();
}
