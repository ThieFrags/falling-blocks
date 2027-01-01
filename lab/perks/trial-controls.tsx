/** Настройки прогона и быстрые действия во время проверки. */
import { keys } from '../../src/domain/common/utils';
import { ELEMENT_PIECES } from '../../src/domain/config/modes/rogue-elements';
import { DIFFICULTIES, DIFFICULTY_KEYS } from '../../src/domain/config/shared/difficulty-levels';
import { SOUVENIRS } from '../../src/domain/content/cards';
import { CLIMB_STEPS } from '../../src/domain/content/climb';
import { game, run } from '../../src/domain/state/state';
import { isFrozen } from '../../src/domain/rules/frozen';
import { takenSlots } from '../../src/domain/rules/fusions';
import { newBossFloors } from '../../src/domain/rules/run-floors';
import { relicLimit } from '../../src/domain/rules/perks';
import { stockTotal } from '../../src/domain/mechanics/tools/stock';
import { Picture, PixelIcon } from '../../src/app/ui/common/picture';
import { useGameState } from '../../src/app/ui/hooks/use-game-state';
import { buildKey, editingBlocked, SOUVENIR_IDS, toggleSouvenir } from './loadout';
import { aidNames, applyAid, modeName, RESOURCE_PACK, SCENES, showCatalog, startTrial, trial } from './trial';

const scenes = keys(SCENES);
const levels = [...DIFFICULTY_KEYS, ...CLIMB_STEPS.map((_, i) => i + 1)];
// этажи с обычными боссами: в «Подъёме» их больше
const floorCount = () => newBossFloors(typeof trial.level === 'number');
const MAX_SEED = 2147483646; // период seededRandom

function Souvenirs() {
  useGameState(buildKey);
  const blocked = useGameState(editingBlocked);
  return (
    <div className="perk-souvenirs" role="group" aria-label="Сувениры">
      {SOUVENIR_IDS.map(id => (
        <button
          type="button"
          key={id}
          title={`${SOUVENIRS[id].name}. ${SOUVENIRS[id].text}`}
          aria-label={SOUVENIRS[id].name}
          aria-pressed={run.souvenirs.includes(id)}
          disabled={blocked}
          onClick={() => toggleSouvenir(id)}
        >
          <Picture of={SOUVENIRS[id]} />
        </button>
      ))}
    </div>
  );
}

export function TrialSetup() {
  const living = useGameState(() => trial.scene === 'living');
  const floor = useGameState(() => trial.floor);
  const floors = Array.from({ length: useGameState(floorCount) }, (_, i) => i + 1);
  return (
    <form
      className="perk-setup"
      onSubmit={e => {
        e.preventDefault();
        startTrial();
      }}
    >
      <h2>Тестовый забег</h2>
      <label className="perk-wide">
        Режим и сложность
        <select
          defaultValue={trial.level}
          onChange={e => {
            trial.level = levels[e.target.selectedIndex];
            trial.floor = Math.min(trial.floor, floorCount());
          }}
        >
          <optgroup label="Рогалик">
            {DIFFICULTY_KEYS.map(id => (
              <option key={id} value={id}>
                Рогалик · {DIFFICULTIES[id].name}
              </option>
            ))}
          </optgroup>
          <optgroup label="Подъём">
            {CLIMB_STEPS.map((step, i) => (
              <option key={step.name} value={i + 1}>
                Подъём · {i + 1}. {step.name}
              </option>
            ))}
          </optgroup>
        </select>
      </label>
      <label>
        Начать с
        <select
          defaultValue={trial.scene}
          onChange={e => {
            trial.scene = scenes[e.target.selectedIndex];
            if (trial.scene === 'living') trial.floor = Math.max(trial.floor, ELEMENT_PIECES.fromFloor);
          }}
        >
          {scenes.map(key => (
            <option key={key} value={key}>
              {SCENES[key].name}
            </option>
          ))}
        </select>
      </label>
      <label>
        Этаж
        <select value={floor} onChange={e => (trial.floor = Number(e.target.value))}>
          {floors.map(n => (
            <option key={n} disabled={living && n < ELEMENT_PIECES.fromFloor}>
              {n}
            </option>
          ))}
        </select>
      </label>
      <label className="perk-seed">
        Зерно
        <input
          type="number"
          min={1}
          max={MAX_SEED}
          defaultValue={trial.seed}
          required
          onChange={e => {
            if (e.target.validity.valid) trial.seed = e.target.valueAsNumber;
          }}
        />
      </label>
      <small>Одинаковое зерно позволяет повторить старт.</small>
      <label className="perk-wide perk-stock">
        <input
          type="checkbox"
          defaultChecked={trial.supplies}
          onChange={e => (trial.supplies = e.target.checked)}
        />
        По {RESOURCE_PACK} каждого ресурса на старте
      </label>
      <Souvenirs />
      <button className="perk-start" type="submit">
        <PixelIcon name="play" />
        Запустить тест
      </button>
    </form>
  );
}

export function TrialControls() {
  const blocked = useGameState(editingBlocked);
  const canAct = useGameState(() => game.state === 'play' && !isFrozen());
  const total = useGameState(stockTotal);
  const crafted = useGameState(() => run.crafted);
  useGameState(buildKey);
  return (
    <section className="perk-trial" aria-label="Тестовый забег">
      <header>
        <button type="button" onClick={showCatalog}>
          ← В каталог
        </button>
        <button className="perk-start" type="button" onClick={startTrial}>
          Повторить
        </button>
      </header>
      <strong>
        {modeName()} · {SCENES[trial.scene].name} · №{trial.seed}
      </strong>
      <p>
        Ресурсы <b>{total}</b> · Крафт <b>{crafted}</b> · Редкие{' '}
        <b>
          {takenSlots()}/{relicLimit()}
        </b>
      </p>
      <Souvenirs />
      <div className="perk-aids">
        {aidNames.map(label => (
          <button type="button" key={label} disabled={!canAct} onClick={() => applyAid(label)}>
            {label}
          </button>
        ))}
      </div>
      <small>
        {blocked
          ? 'Закончи выбор или вернись в каталог, чтобы сменить сборку.'
          : 'Смена действует сразу. Для новой очереди фигур и бонусов входа нажми «Повторить».'}
      </small>
    </section>
  );
}
