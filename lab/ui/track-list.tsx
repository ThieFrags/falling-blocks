/** список мелодий */
import { useGameState } from '../../src/app/ui/hooks/use-game-state';
import { selectTrack } from '../player';
import { lab } from '../state';
import { TRACK_GROUPS, TRACK_INFO } from '../tracks';
import { VARIANTS } from '../variants';

export function TrackList() {
  const current = useGameState(() => lab.track);
  return TRACK_GROUPS.map(([title, tracks]) => (
    <section key={title}>
      <h2>{title}</h2>
      {tracks.map(key => (
        <button
          key={key}
          type="button"
          className="lab-track"
          data-track={key}
          aria-pressed={key === current}
          onClick={() => selectTrack(key)}
        >
          <b>{TRACK_INFO[key].name}</b>
          <code>{key}</code>
          <small>{TRACK_INFO[key].places}</small>
          {key in VARIANTS.tracks && <em>есть вариант</em>}
        </button>
      ))}
    </section>
  ));
}
