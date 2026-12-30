/** Звук на стенде: громкость и все звуки босса кнопками. */
import { VOLUME_PERCENT } from '../../src/domain/config/shared/player-settings';
import { settings } from '../../src/domain/state/state';
import { keys } from '../../src/domain/common/utils';
import { Slider } from '../../src/app/ui/common/slider';
import { useGameState } from '../../src/app/ui/hooks/use-game-state';
import { cuesOf, playLegendCue } from '../../src/infrastructure/audio/legends/legend-player';
import { setMusic, setMusicVolume, setSounds } from '../../src/infrastructure/audio/music/player';
import { initAudio } from '../../src/infrastructure/audio/synth';
import { current, lab } from './arena-state';

// браузер разрешает звук только после нажатия
export function initSound() {
  addEventListener('pointerdown', unlock);
  addEventListener('keydown', unlock);
}
function unlock() {
  initAudio();
  removeEventListener('pointerdown', unlock);
  removeEventListener('keydown', unlock);
}

const PERCENT = 100;

export function SoundPanel() {
  const music = useGameState(() => settings.music);
  const sounds = useGameState(() => settings.sounds);
  const volume = useGameState(() => Math.round(settings.musicVolume * PERCENT));
  useGameState(() => lab.boss); // у каждого босса свои кнопки
  const { sound } = current(),
    cues = cuesOf(sound);
  return (
    <section>
      <h2>Звук</h2>
      <div className="boss-row">
        <button type="button" aria-pressed={music} onClick={() => setMusic(!music)}>
          Музыка
        </button>
        <button type="button" aria-pressed={sounds} onClick={() => setSounds(!sounds)}>
          Звуки
        </button>
      </div>
      <Slider
        id="legendVolume"
        label="Громкость музыки"
        value={volume}
        range={[VOLUME_PERCENT.min, VOLUME_PERCENT.max, VOLUME_PERCENT.step]}
        format={v => `${v}%`}
        onChange={v => setMusicVolume(v / PERCENT)}
      />
      <details>
        <summary>Послушать звуки по одному</summary>
        <div className="boss-row" id="cues">
          {keys(cues).map(id => (
            <button key={id} type="button" onClick={() => playLegendCue(sound, id)}>
              {cues[id].name}
            </button>
          ))}
        </div>
      </details>
    </section>
  );
}
