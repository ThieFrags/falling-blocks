/** песня «Ритмики»: части и такты, круг, слои при комбо */
import { COMBO_LAYERS } from '../../src/domain/config/modes/rhythm-timing';
import { BARS, BEATS, SONG } from '../../src/domain/content/song';
import { Chips } from '../../src/app/ui/common/chips';
import { useGameState } from '../../src/app/ui/hooks/use-game-state';
import { SONG_BARS, SONG_CYCLES, seekSong, song } from '../song';
import { lab } from '../state';

const COMBOS = [0, ...COMBO_LAYERS].map(n => [String(n), String(n)] as const);
const CYCLES = Array.from({ length: SONG_CYCLES }, (_, n) => [String(n), String(n + 1)] as const);
const bars = Array.from({ length: BARS }, (_, bar) => bar);

export function SongPanel() {
  const heard = useGameState(() => Math.max(song.bar, Math.floor((song.beat ?? 0) / BEATS)));
  const combo = useGameState(() => lab.combo);
  const cycle = Math.floor(heard / SONG_BARS);
  return (
    <>
      <div className="lab-scale" id="songScale">
        {SONG.map((section, part) => (
          <div key={section.name}>
            <span>{section.name}</span>
            {bars.map(bar => {
              const n = part * BARS + bar;
              return (
                <button
                  key={bar}
                  type="button"
                  className={n === heard % SONG_BARS ? 'on' : ''}
                  aria-label={`Такт ${n + 1}, ${section.name}`}
                  onClick={() => seekSong(cycle * SONG_BARS + n)}
                />
              );
            })}
          </div>
        ))}
      </div>
      <div className="lab-row">
        <span>Комбо</span>
        <Chips
          id="combos"
          name="combo"
          options={COMBOS}
          current={String(combo)}
          onPick={key => (lab.combo = +key)}
        />
        <span>Круг</span>
        <Chips
          id="cycles"
          name="cycle"
          options={CYCLES}
          current={String(cycle % SONG_CYCLES)}
          onPick={key => seekSong(+key * SONG_BARS + (heard % SONG_BARS))}
        />
      </div>
      <p className="lab-hint">
        Слои и темп меняются с нового такта. Каждый круг в своей тональности. После паузы, как в игре, такт
        отсчёта, и песня идёт с начала такта.
      </p>
    </>
  );
}
