/** движения босса над полем и цифры урона */
import type { VoiceMood } from '../../domain/types';
import { BOSS_THROW } from '../../domain/config/modes/boss-fight';
import { boss } from '../../domain/state/state';
import { $, random } from '../common/dom';

const THROW_MS = 380,
  HURT_MS = 360;

// смеётся только голосом
const POSES: Partial<Record<VoiceMood, [frames: Keyframe[], duration: number]>> = {
  windup: [[{ transform: 'none' }, { transform: 'scale(1.12,.84) translateY(8%)' }], BOSS_THROW.windupMs],
  throw: [
    [{ transform: 'scale(1.12,.84) translateY(8%)' }, { transform: 'scale(.9,1.16)' }, { transform: 'none' }],
    THROW_MS,
  ],
  hurt: [
    [
      { transform: 'translateX(-9px) rotate(-5deg)', filter: 'brightness(3) saturate(0)' },
      { transform: 'translateX(9px) rotate(5deg)', filter: 'brightness(1.8)' },
      { transform: 'translateX(-5px)' },
      { transform: 'none' },
    ],
    HURT_MS,
  ],
};

export function bossPose(mood: VoiceMood) {
  const pose = POSES[mood];
  if (boss.dying || !pose) return;
  const [frames, duration] = pose;
  $('bossSprite').animate(frames, { duration, easing: 'ease-out' });
}

export function showBossNumber(text: string, color: string) {
  boss.numbers.push({ text, color, t: 0, dx: random(-30, 30) });
}
