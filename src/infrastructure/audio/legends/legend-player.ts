/** играет музыку и звуки боя с легендарным боссом */
import type { AnyBattle } from '../../../domain/arena/battle';
import { settings } from '../../../domain/state/state';
import { audio } from '../state';
import { COMMON_CUES, reactCommon } from './common-cues';
import type { LegendCue, LegendSound, PlayCue } from './legend-sound';

const AHEAD_SECONDS = 0.12, // на сколько вперёд готовим ноты
  START_DELAY_SECONDS = 0.05,
  BREATH_MS = 1200,
  OPEN_FILTER_HZ = 20_000;

export const STEPS = 128; // шестнадцатых в круге, восемь тактов

const player = { battle: null as AnyBattle | null, phase: 0, step: 0, nextAt: 0 };

// Своя громкость боя: вышел из него, и всё, что уже запланировано, стихает
const FADE_SECONDS = 0.04;
let bus: { sfx: GainNode; music: GainNode } | null = null;

export function openLegendBus() {
  closeLegendBus();
  if (!audio.ctx) return;
  bus = { sfx: audio.ctx.createGain(), music: audio.ctx.createGain() };
  bus.sfx.connect(audio.sfxBus);
  bus.music.connect(audio.musicBus);
}

export function closeLegendBus() {
  if (bus && audio.ctx)
    for (const g of [bus.sfx, bus.music]) g.gain.setTargetAtTime(0, audio.ctx.currentTime, FADE_SECONDS);
  bus = null;
}

export function inLegendBus(play: () => void) {
  if (!bus) {
    play();
    return;
  }
  const { sfxBus, musicBus } = audio;
  Object.assign(audio, { sfxBus: bus.sfx, musicBus: bus.music });
  try {
    play();
  } finally {
    Object.assign(audio, { sfxBus, musicBus });
  }
}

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
    inLegendBus(() =>
      sound.step({ t: player.nextAt, i: player.step % STEPS, dur, phase: battle.phase, tension }),
    );
    player.step++;
    player.nextAt += dur;
  }
}

// все звуки боя: свои у босса и общие; свой с тем же именем важнее
export const cuesOf = (sound: LegendSound): Record<string, LegendCue> => ({ ...COMMON_CUES, ...sound.cues });

export function playLegendCue(sound: LegendSound, id: string, power = 1, delaySeconds = 0) {
  if (audio.ctx) inLegendBus(() => cuesOf(sound)[id].play(audio.ctx!.currentTime + delaySeconds, power));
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

// чернила и темнота обычных боссов глушат музыку, а в новый бой это переходить не должно
export function openFilter() {
  if (audio.ctx) audio.filter.frequency.value = OPEN_FILTER_HZ;
}

export function pauseLegendSound(isPaused: boolean) {
  const { ctx } = audio;
  if (isPaused && ctx?.state === 'running') ctx.suspend();
  if (!isPaused && ctx?.state === 'suspended') ctx.resume();
}
