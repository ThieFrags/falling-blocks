/** «Подъём»: ступени и мастерская */
import { useState } from 'react';
import type { ClimbStep, WorkshopId } from '../../../domain/types';
import { keys } from '../../../domain/common/utils';
import { CLIMB_STEPS, WORKSHOP } from '../../../domain/content/climb';
import { sound } from '../../../domain/ports/ports';
import { climbRules, workshopPrice } from '../../../domain/rules/climb';
import { describeSpeed } from '../../../domain/rules/difficulty';
import { climb } from '../../../domain/state/state';
import { buyWorkshop, selectClimbStep } from '../../../domain/mechanics/run/climb';
import { savedRun } from '../../../domain/mechanics/run/run-save';
import { continueRun, openMenu, startGame } from '../../../domain/mechanics/match/match';
import { speaker } from '../../common/speaker';
import { InfoRow } from '../common/info-row';
import { LevelPips } from '../common/level-pips';
import { Picture, PixelIcon } from '../common/picture';
import { SavedRunInfo } from '../common/saved-run';
import { useGameState } from '../hooks/use-game-state';

export function ClimbScreen() {
  const shards = useGameState(() => climb.shards);
  const speed = useGameState(() => describeSpeed(climbRules(climb.step)));
  const [saved] = useState(() => savedRun('climb')); // экран открывается заново после каждого забега
  return (
    <section className="menu" id="climbScreen" data-shake>
      <h2 className="screen-title">Подъём</h2>
      <div className="climb">
        <div className="panel climb-side">
          <h2>Ступени</h2>
          <div id="climbSteps" role="group" aria-label="Ступень">
            {CLIMB_STEPS.map((step, i) => (
              <StepButton key={step.name} step={step} number={i + 1} />
            ))}
          </div>
          <p id="climbSpeed">{speed}</p>
        </div>
        <div className="panel climb-side">
          <h2 id="climbHead">
            <PixelIcon name="shard" />
            <b id="climbShards">{shards}</b>
            <span>Мастерская</span>
          </h2>
          <div id="climbShop">
            {keys(WORKSHOP).map(id => (
              <WorkshopButton key={id} id={id} />
            ))}
          </div>
          <p>Осколки дают комнаты и боссы. При проигрыше они остаются.</p>
        </div>
      </div>
      {saved && <SavedRunInfo saved={saved} />}
      <div className="menu-actions">
        {saved && (
          <button className="btn primary big" id="climbContinue" type="button" onClick={continueRun}>
            Продолжить
          </button>
        )}
        <button
          className={saved ? 'btn' : 'btn primary big'}
          id="climbPlay"
          type="button"
          onClick={startGame}
        >
          {saved ? 'Новый забег' : 'В забег'}
        </button>
        <button className="btn" id="climbBack" type="button" onClick={openMenu}>
          Назад
        </button>
      </div>
    </section>
  );
}

function StepButton({ step, number }: { step: ClimbStep; number: number }) {
  const selected = useGameState(() => climb.step);
  const isLocked = number > climb.open;
  const icon = isLocked ? 'lock' : number <= climb.best ? 'star' : 'flag';
  // усложнения складываются: всё до выбранной ступени подсвечено
  return (
    <button
      className={number <= selected ? 'climb-step active' : 'climb-step'}
      type="button"
      disabled={isLocked}
      title={isLocked ? 'Сначала пройди предыдущую ступень' : undefined}
      aria-pressed={number === selected}
      onClick={() => selectClimbStep(number)}
    >
      <b>{number}</b>
      <InfoRow picture={<PixelIcon name={icon} />} name={step.name} text={step.text} />
    </button>
  );
}

function WorkshopButton({ id }: { id: WorkshopId }) {
  const item = WORKSHOP[id];
  const max = item.cost.length;
  const level = useGameState(() => climb.levels[id] ?? 0);
  const price = useGameState(() => workshopPrice(id));
  const isTooExpensive = useGameState(() => price !== undefined && climb.shards < price);
  const isFull = price === undefined;

  const buy = (button: HTMLButtonElement) => {
    button.blur(); // иначе пробел купил бы и следующий уровень
    if (!buyWorkshop(id)) return;
    sound.unlock();
    speaker.play('pick');
  };

  return (
    <button
      className={isFull ? 'workshop-item full' : 'workshop-item'}
      type="button"
      disabled={isFull || isTooExpensive}
      onClick={e => buy(e.currentTarget)}
    >
      <InfoRow picture={<Picture of={item} />} name={item.name} text={item.text(Math.min(level + 1, max))} />
      <span className="workshop-side">
        <span className="price">
          {isFull ? 'куплено' : price}
          {!isFull && <PixelIcon name="shard" />}
        </span>
        {max > 1 && <LevelPips level={level} max={max} />}
      </span>
    </button>
  );
}
