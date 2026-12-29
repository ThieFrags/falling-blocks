/** фоновая мелодия: шкала с тактами, повтор отрезка, ярость и помехи */
import { BOSSES, THROWABLES } from '../../src/domain/content/bosses';
import { hasCurse } from '../../src/domain/rules/boss';
import { dropFocus } from '../../src/app/common/dom';
import { useGameState } from '../../src/app/ui/hooks/use-game-state';
import {
  BAR,
  BARS,
  BEAT,
  isInLoop,
  isRaging,
  melody,
  seekMelody,
  setCurse,
  setLoop,
  setRage,
} from '../melody';
import { MUSIC_CURSES } from '../player';
import { lab } from '../state';
import { bossOf } from '../tracks';
import { Toggle } from './toggle';

const bars = Array.from({ length: BARS }, (_, bar) => bar);
const beats = Array.from({ length: BAR / BEAT }, (_, beat) => beat);

const SEAM = { from: BARS - 2, to: 1 }; // два последних такта и два первых

function Scale() {
  const heard = useGameState(() => Math.floor(melody.step / BEAT));
  const loop = useGameState(() => lab.loop);
  return (
    <div className="lab-scale" id="scale">
      {bars.map(bar => (
        <div key={bar} className={isInLoop(bar * BAR, loop) ? '' : 'out'}>
          <span>{bar + 1}</span>
          {beats.map(beat => {
            const n = bar * beats.length + beat;
            return (
              <button
                key={beat}
                type="button"
                className={n === heard ? 'on' : ''}
                aria-label={`Такт ${bar + 1}, доля ${beat + 1}`}
                onClick={() => seekMelody(n * BEAT)}
              />
            );
          })}
        </div>
      ))}
    </div>
  );
}

function BarSelect({
  label,
  value,
  onPick,
}: {
  label: string;
  value: number;
  onPick: (bar: number) => void;
}) {
  return (
    <label>
      {label}{' '}
      <select
        value={value}
        onChange={e => {
          onPick(+e.target.value);
          dropFocus(); // дальше стрелки снова листают такты
        }}
      >
        {bars.map(bar => (
          <option key={bar} value={bar}>
            {bar + 1}
          </option>
        ))}
      </select>
    </label>
  );
}

function LoopRow() {
  const loop = useGameState(() => lab.loop);
  const { from, to } = loop ?? { from: 0, to: BARS - 1 };
  const isSeam = from === SEAM.from && to === SEAM.to;
  const repeatBar = () => {
    const bar = Math.floor(melody.step / BAR);
    setLoop({ from: bar, to: bar });
  };
  return (
    <div className="lab-row" id="loop">
      <span>Повтор</span>
      <button className="btn small" type="button" aria-pressed={!loop} onClick={() => setLoop(null)}>
        Весь круг
      </button>
      <button className="btn small" type="button" aria-pressed={isSeam} onClick={() => setLoop(SEAM)}>
        Стык: {SEAM.from + 1}–{BARS} → 1–{SEAM.to + 1}
      </button>
      <button className="btn small" type="button" onClick={repeatBar}>
        Этот такт
      </button>
      <BarSelect label="с такта" value={from} onPick={bar => setLoop({ from: bar, to })} />
      <BarSelect label="по" value={to} onPick={bar => setLoop({ from, to: bar })} />
      <Toggle
        id="loopGap"
        label="Тишина между повторами"
        isOn={() => lab.loopGap}
        onSwitch={on => (lab.loopGap = on)}
      />
    </div>
  );
}

function FightRow() {
  const boss = bossOf(useGameState(() => lab.track));
  if (!boss) return <p className="lab-hint">Ярость и помехи бывают только в боях, у этой мелодии их нет.</p>;
  return (
    <div className="lab-row" id="fight">
      <span>{BOSSES[boss].name}</span>
      <Toggle id="rage" label="Ярость" isOn={isRaging} onSwitch={setRage} />
      {MUSIC_CURSES.map(kind => (
        <Toggle
          key={kind}
          id={`curse-${kind}`}
          label={THROWABLES[kind].name}
          isOn={() => hasCurse(kind)}
          onSwitch={on => setCurse(kind, on)}
        />
      ))}
    </div>
  );
}

export const MelodyPanel = () => (
  <>
    <Scale />
    <LoopRow />
    <FightRow />
  </>
);
