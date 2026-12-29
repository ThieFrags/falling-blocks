/** кнопки всех звуков */
import { useGameState } from '../../src/app/ui/hooks/use-game-state';
import { SOUND_GROUPS, VOICES, playSound } from '../sounds';
import { lab } from '../state';
import { VARIANTS } from '../variants';

type Group = (typeof SOUND_GROUPS)[number];

function SoundRow({ sounds }: { sounds: Group['sounds'] }) {
  const last = useGameState(() => lab.sound);
  return (
    <div className="lab-sounds">
      {sounds.map(sound => (
        <button
          key={sound.id}
          type="button"
          data-sound={sound.id}
          className={sound.id === last ? 'last' : ''}
          onClick={() => playSound(sound)}
        >
          {sound.name}
          {sound.id in VARIANTS.sounds && <em>есть вариант</em>}
        </button>
      ))}
    </div>
  );
}

export const SoundBoard = () => (
  <section className="panel lab-board" aria-label="Звуки">
    {SOUND_GROUPS.map(({ title, sounds }) => (
      <div key={title}>
        <h2>{title}</h2>
        <SoundRow sounds={sounds} />
      </div>
    ))}
    <div>
      <h2>Голоса боссов</h2>
      <div className="lab-voices">
        {VOICES.map(({ title, sounds }) => (
          <div key={title}>
            <span>{title}</span>
            <SoundRow sounds={sounds} />
          </div>
        ))}
      </div>
    </div>
  </section>
);
