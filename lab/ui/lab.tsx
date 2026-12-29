/** страница стенда */
import { useGameState } from '../../src/app/ui/hooks/use-game-state';
import { SONG_TRACK } from '../tracks';
import { lab } from '../state';
import { MelodyPanel } from './melody-panel';
import { MeterPanel } from './meter-panel';
import { NotesPanel } from './notes-panel';
import { PlayerHead } from './player-head';
import { SongPanel } from './song-panel';
import { SoundBoard } from './sound-board';
import { TrackList } from './track-list';

export function Lab() {
  const track = useGameState(() => lab.track);
  return (
    <main className="lab">
      <aside className="lab-tracks">
        <h1>Звуковой стенд</h1>
        <TrackList />
      </aside>
      <div className="lab-center">
        <section className="panel lab-player" aria-label="Плеер">
          <PlayerHead />
          {track === SONG_TRACK ? <SongPanel /> : <MelodyPanel />}
          <MeterPanel />
        </section>
        <SoundBoard />
      </div>
      <NotesPanel />
    </main>
  );
}
