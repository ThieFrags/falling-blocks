/** играет музыку и звуки боя с легендарным боссом */
import type { AnyBattle } from '../../../domain/arena/battle';
import { settings } from '../../../domain/state/state';
import { audio } from '../state';
import { COMMON_CUES, reactCommon } from './common-cues';
import type { LegendCue, LegendSound, PlayCue } from './legend-sound';

const AHEAD_SECONDS = 0.12, // на сколько вперёд готовим ноты
  START_DELAY_SECONDS = 0.05,
  BREATH_MS = 1200;

export const STEPS = 128; // шестнадцатых в круге, восемь тактов

const player = { battle: null as AnyBattle | null, phase: 0, step: 0, nextAt: 0 };

export const stepSeconds = (sound: LegendSound, phase: number) => 60 / sound.bpm[phase] / 4;

// Раз в кадр. speed: замедление стенда, музыка тянется вместе с боем
export function tickLegendMusic(sound: LegendSound, battle: AnyBattle, speed: number) {
  if (!audio.ctx) return;
  const now = audio.ctx.currentTime;
  if (battle !== player.battle) Object.assign(player, { battle, phase: battle.phase, step: 0, nextAt: 0 });
  if (battle.phase !== player.phase) {
    const breath = (sound.breathMs ?? BREATH_MS) / 1000 / speed;
    Object.assign(player, { phase: battle.phase, step: 0, nextAt: now + breath });
  }
  if (!settings.music || battle.status !== 'play') return;
  if (player.nextAt < now) player.nextAt = now + START_DELAY_SECONDS;
  const dur = stepSeconds(sound, battle.phase) / speed,
    tension = Math.min(1, Math.max(0, sound.tension?.(battle) ?? 0));
  while (player.nextAt < now + AHEAD_SECONDS) {
    sound.step({ t: player.nextAt, i: player.step % STEPS, dur, phase: battle.phase, tension });
    player.step++;
    player.nextAt += dur;
  }
}

// все звуки боя: свои у босса и общие; свой с тем же именем важнее
export const cuesOf = (sound: LegendSound): Record<string, LegendCue> => ({ ...COMMON_CUES, ...sound.cues });

export function playLegendCue(sound: LegendSound, id: string, power = 1, delaySeconds = 0) {
  if (audio.ctx) cuesOf(sound)[id].play(audio.ctx.currentTime + delaySeconds, power);
}

export function reactLegendSound(
  sound: LegendSound,
  battle: AnyBattle,
  event: AnyBattle['events'][number],
  speed: number,
) {
  const play: PlayCue = (id, { power, delayMs = 0 } = {}) =>
    playLegendCue(sound, id, power, delayMs / 1000 / speed);
  if (!sound.react(battle, event, play)) reactCommon(event, play);
}

export function pauseLegendSound(isPaused: boolean) {
  const { ctx } = audio;
  if (isPaused && ctx?.state === 'running') ctx.suspend();
  if (!isPaused && ctx?.state === 'suspended') ctx.resume();
}
