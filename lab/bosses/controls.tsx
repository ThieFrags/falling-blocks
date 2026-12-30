/** Правая колонка: анимации, готовые ситуации, приёмы и настройки боя. */
import type { ArenaAction } from '../../src/domain/arena/legend';
import { keys } from '../../src/domain/common/utils';
import { useGameState } from '../../src/app/ui/hooks/use-game-state';
import { SPEEDS, current, lab, openScene, playMove, restart, showLook, startFight } from './arena-state';
import { KEY_LABELS } from './keys';

const Check = ({ field, label }: { field: 'isRepeating' | 'isWaiting' | 'isImmortal'; label: string }) => {
  const checked = useGameState(() => lab[field]);
  return (
    <label className="boss-check">
      <input
        type="checkbox"
        checked={checked}
        onChange={e => {
          lab[field] = e.target.checked;
          if (field === 'isImmortal') lab.battle.isImmortal = e.target.checked;
        }}
      />
      {label}
    </label>
  );
};

export function Clock() {
  const speed = useGameState(() => lab.speed);
  const isPaused = useGameState(() => lab.isPaused);
  const frame = useGameState(() => lab.frameMs.toFixed(1));
  return (
    <div className="boss-row" role="group" aria-label="Время">
      {SPEEDS.map(value => (
        <button key={value} type="button" aria-pressed={value === speed} onClick={() => (lab.speed = value)}>
          ×{String(value).replace('.', ',')}
        </button>
      ))}
      <button type="button" aria-pressed={isPaused} onClick={() => (lab.isPaused = !lab.isPaused)}>
        Пауза (P)
      </button>
      <button type="button" onClick={restart}>
        Заново
      </button>
      <small title="Сколько занимает рисование одного кадра">кадр {frame.replace('.', ',')} мс</small>
    </div>
  );
}

function Phases({ onPick }: { onPick: (phase: number) => void }) {
  const phase = useGameState(() => lab.battle.phase);
  const { phases } = current().legend;
  return (
    <section>
      <h2>Фаза</h2>
      <div className="boss-row" id="phases">
        {phases.map((p, i) => (
          <button key={p.name} type="button" aria-pressed={i === phase} onClick={() => onPick(i)}>
            {i + 1}. {p.name}
          </button>
        ))}
      </div>
      <p>{phases[phase].rule}</p>
      <p className="boss-help">{phases[phase].help}</p>
    </section>
  );
}

export function LookPanel() {
  const phase = useGameState(() => lab.battle.phase);
  const moveId = useGameState(() => lab.moveId);
  const moves = current().view.moves.filter(m => !m.phases || m.phases.includes(phase));
  return (
    <>
      <Phases onPick={showLook} />
      <section>
        <h2>Анимации</h2>
        <div className="boss-row" id="moves">
          {moves.map(m => (
            <button key={m.id} type="button" aria-pressed={m.id === moveId} onClick={() => playMove(m.id)}>
              {m.name}
            </button>
          ))}
        </div>
        <Check field="isRepeating" label="Повторять по кругу" />
      </section>
    </>
  );
}

function Tricks() {
  const { tricks } = current().legend;
  if (!tricks.length) return null;
  return (
    <section>
      <h2>Приём прямо сейчас</h2>
      <div className="boss-row" id="tricks">
        {tricks.map(t => (
          <button
            key={t.id}
            type="button"
            title={t.text}
            onClick={() => {
              if (lab.battle.status === 'play' && !lab.battle.steps.length) t.run(lab.battle);
            }}
          >
            {t.name}
          </button>
        ))}
      </div>
    </section>
  );
}

export function MechanicsPanel() {
  const sceneId = useGameState(() => lab.sceneId);
  const { scenes } = current().legend,
    scene = scenes.find(s => s.id === sceneId);
  return (
    <>
      <section>
        <h2>Готовые ситуации</h2>
        <div className="boss-row" id="scenes">
          {scenes.map(s => (
            <button key={s.id} type="button" aria-pressed={s === scene} onClick={() => openScene(s.id)}>
              {s.name}
            </button>
          ))}
        </div>
        {scene && <p>{scene.text}</p>}
        <Check field="isWaiting" label="Фигура ждёт: время идёт только после хода" />
      </section>
      <Tricks />
      <KeyHelp />
    </>
  );
}

const MAX_SEED = 2147483646; // период seededRandom

export function FightPanel() {
  const seed = useGameState(() => lab.seed);
  return (
    <>
      <Phases onPick={startFight} />
      <section>
        <h2>Настройки боя</h2>
        <label className="boss-check">
          Зерно
          <input
            type="number"
            min={1}
            max={MAX_SEED}
            value={seed}
            onChange={e => (lab.seed = Math.max(1, Math.min(MAX_SEED, Math.round(+e.target.value) || 1)))}
          />
          <small>с «Заново» те же фигуры</small>
        </label>
        <Check field="isImmortal" label="Бессмертие: вместо поражения поле очищается" />
      </section>
      <Tricks />
      <KeyHelp />
    </>
  );
}

const USUAL_STEERING = 'Стрелки двигают, стрелка по полёту ускоряет, навстречу поворачивает.';

function KeyHelp() {
  const powers: Partial<Record<ArenaAction, string>> = current().legend.powers ?? {};
  return (
    <section>
      <h2>Клавиши</h2>
      <p>{current().legend.steering ?? USUAL_STEERING}</p>
      <p>X и Z поворот, A на 180°, пробел сброс, C или Shift Hold.</p>
      {keys(powers).map(action => (
        <p key={action} className="boss-help">
          {KEY_LABELS[action]}: {powers[action]}
        </p>
      ))}
    </section>
  );
}
