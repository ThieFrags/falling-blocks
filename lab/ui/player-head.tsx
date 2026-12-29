/** верх плеера: пуск, место, вариант, громкость и уровень игры */
import { settings, game } from '../../src/domain/state/state';
import { VOLUME_PERCENT } from '../../src/domain/config/shared/player-settings';
import { Chips } from '../../src/app/ui/common/chips';
import { Slider } from '../../src/app/ui/common/slider';
import { useGameState } from '../../src/app/ui/hooks/use-game-state';
import { gameSpeaker } from '../../src/infrastructure/audio/speaker';
import { melody } from '../melody';
import { isSong, placeText, setVariant, songPartText, togglePlaying } from '../player';
import { songTempo } from '../song';
import { lab } from '../state';
import { GAME_TRACKS, TRACK_INFO } from '../tracks';
import { VARIANTS } from '../variants';

const LAST_LEVEL = 30; // самые медленные мелодии к этому уровню упираются в предел темпа

const VARIANT_CHOICE = [
  ['now', 'Сейчас'],
  ['variant', 'Вариант'],
] as const;
const hasVariants = Object.keys({ ...VARIANTS.tracks, ...VARIANTS.sounds }).length > 0;

function tempoText() {
  if (isSong()) return `${songTempo()} уд/мин`;
  const start = `${GAME_TRACKS[lab.track]![0]} уд/мин`;
  return lab.isPlaying && melody.bpm ? `${start}, сейчас ${Math.round(melody.bpm)}` : start;
}

export function PlayerHead() {
  const { name } = TRACK_INFO[useGameState(() => lab.track)];
  const isPlaying = useGameState(() => lab.isPlaying);
  const place = useGameState(placeText);
  const tempo = useGameState(tempoText);
  const part = useGameState(() => (isSong() ? songPartText() : null));
  const useVariant = useGameState(() => lab.useVariant);
  const volume = useGameState(() => settings.musicVolume);
  const level = useGameState(() => game.level);
  const { min, max, step } = VOLUME_PERCENT;

  return (
    <>
      <div className="lab-head">
        <button className="btn primary" type="button" id="play" onClick={togglePlaying}>
          {isPlaying ? 'Пауза' : 'Играть'}
        </button>
        <output id="place">{place}</output>
        <p>
          <b>{name}</b>
          <span id="tempo">{tempo}</span>
          {part && <span>{part}</span>}
        </p>
        {hasVariants && (
          <Chips
            id="variants"
            name="variant"
            options={VARIANT_CHOICE}
            current={useVariant ? 'variant' : 'now'}
            onPick={key => setVariant(key === 'variant')}
          />
        )}
      </div>
      <div className="lab-sliders">
        <Slider
          id="volume"
          label="Громкость музыки"
          value={Math.round(volume * 100)}
          range={[min, max, step]}
          format={value => `${value}%`}
          onChange={value => gameSpeaker.setMusicVolume(value / 100)}
        />
        <Slider
          id="level"
          label="Уровень игры (темп)"
          value={level}
          range={[1, LAST_LEVEL, 1]}
          format={String}
          onChange={value => (game.level = value)}
        />
      </div>
    </>
  );
}
