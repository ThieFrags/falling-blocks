/** UPGRADER: слева ставка, в центре круг со стрелкой, справа цель */
import { useLayoutEffect, useRef } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import type { Attempt, Machine, Stake } from '../../../domain/types';
import { percent, plural, resources } from '../../../domain/common/utils';
import { UPGRADER } from '../../../domain/config/modes/rogue-upgrader';
import { RELICS, SOUVENIRS, UPGRADES } from '../../../domain/content/cards';
import { run, upgrader } from '../../../domain/state/state';
import {
  canStake,
  isSame,
  isTargetUseful,
  portionSize,
  stakeable,
  upgradeChance,
} from '../../../domain/rules/upgrader';
import {
  canUpgrade,
  changePortions,
  closeAttempt,
  leaveUpgrader,
  maxPortions,
  pickTarget,
  startUpgrade,
  stopSpin,
  toggleStake,
} from '../../../domain/mechanics/rewards/upgrader';
import { drawWheel, restTurn } from '../../canvas/sprites/wheel';
import { LevelPips } from '../common/level-pips';
import { Picture, PixelIcon } from '../common/picture';
import { useGameState } from '../hooks/use-game-state';

export function UpgraderScreen() {
  const machine = useGameState(() => upgrader.open);
  return machine && <OpenMachine machine={machine} />;
}

const infoOf = (item: Stake) =>
  item.kind === 'card'
    ? UPGRADES[item.id]
    : item.kind === 'relic'
      ? RELICS[item.id]
      : { ...SOUVENIRS[item.id] };
const keyOf = (item: Stake) => `${item.kind}-${item.id}`;
const levelOf = (item: Stake) => (item.kind === 'card' ? (run.cards[item.id] ?? 0) : 0);
const textOf = (item: Stake, level = levelOf(item)) =>
  item.kind === 'card' ? UPGRADES[item.id].text(level) : infoOf(item).text.toString();

function OpenMachine({ machine }: { machine: Machine }) {
  const { shelf, stakes, target, triesLeft, attempt } = machine;
  const shown = attempt?.stakes ?? stakes;
  return (
    <section
      id="upgrader"
      aria-labelledby="upgraderTitle"
      data-result={attempt?.stage === 'done' ? (attempt.isWon ? 'won' : 'lost') : undefined}
    >
      {attempt?.stage === 'spin' && (
        <button className="upg-skip" type="button" aria-label="Остановить стрелку" onClick={stopSpin} />
      )}
      <div className="choice-board upg-board" data-rare>
        <h2 className="screen-title" id="upgraderTitle">
          <PixelIcon name="upgrader" /> UPGRADER
        </h2>
        <div className="upg-grid">
          <div className="upg-side">
            <h3>Ставка</h3>
            <StakeSlot stakes={shown} attempt={attempt} portions={machine.portions} />
            <h3>Твои вещи</h3>
            <div className="upg-list" id="upgraderItems">
              {stakeable()
                .filter(item => !stakes.some(s => isSame(s, item)))
                .map(item => (
                  <Tile
                    key={keyOf(item)}
                    item={item}
                    isDisabled={!!attempt || !canStake(item)}
                    onClick={() => toggleStake(item)}
                  />
                ))}
            </div>
            <Portions machine={machine} />
          </div>

          <div className="upg-middle">
            <Wheel attempt={attempt} />
            <button
              className="btn primary"
              id="upgraderStart"
              type="button"
              disabled={!canUpgrade()}
              onClick={startUpgrade}
            >
              Улучшить
            </button>
            <p className="upg-tries">{triesLeft ? 'Осталось попыток: ' + triesLeft : 'Попыток больше нет'}</p>
          </div>

          <div className="upg-side">
            <h3>Цель</h3>
            <div className="upg-slot upg-target" data-kind={target?.kind}>
              {target ? (
                <>
                  <Picture of={infoOf(target)} />
                  <div>
                    <strong>{infoOf(target).name}</strong>
                    <span>{textOf(target, UPGRADES[target.id as keyof typeof UPGRADES]?.max)}</span>
                  </div>
                </>
              ) : (
                <p>Выбери с полки, что хочешь получить</p>
              )}
            </div>
            <h3>Полка</h3>
            <div className="upg-list" id="upgraderShelf">
              {shelf.map(item => (
                <Tile
                  key={keyOf(item)}
                  item={item}
                  level={item.kind === 'card' ? UPGRADES[item.id].max : 0}
                  isPicked={!!target && isSame(target, item)}
                  isDisabled={!!attempt || !isTargetUseful(item)}
                  onClick={() => pickTarget(item)}
                />
              ))}
            </div>
          </div>
        </div>
        <div className="upg-foot">
          <PixelIcon name="mechanic" />
          <p className="upg-says">
            <b>Улучшайзер 3000</b>
            {mechanicSays(machine)}
          </p>
          <button
            className="btn"
            id="upgraderLeave"
            type="button"
            disabled={!!attempt}
            onClick={leaveUpgrader}
          >
            К боссу
          </button>
        </div>
        {attempt?.stage === 'done' && <Result attempt={attempt} name={target ? infoOf(target).name : ''} />}
      </div>
    </section>
  );
}

interface TileProps {
  item: Stake;
  level?: number;
  isPicked?: boolean;
  isDisabled: boolean;
  onClick(): void;
}
function Tile({ item, level = levelOf(item), isPicked, isDisabled, onClick }: TileProps) {
  const { name } = infoOf(item);
  return (
    <button
      className="upg-tile"
      type="button"
      data-kind={item.kind}
      aria-pressed={isPicked}
      disabled={isDisabled}
      title={`${name}: ${textOf(item, level)}`}
      onClick={onClick}
    >
      <Picture of={infoOf(item)} />
      <span>{name}</span>
      {item.kind === 'card' && UPGRADES[item.id].max > 1 && (
        <LevelPips level={level} max={UPGRADES[item.id].max} />
      )}
    </button>
  );
}

interface StakeSlotProps {
  stakes: Stake[];
  attempt: Attempt | null;
  portions: number;
}
function StakeSlot({ stakes, attempt, portions }: StakeSlotProps) {
  const amount = attempt?.resources ?? portions * portionSize();
  return (
    <div className="upg-slot" id="upgraderStakes">
      {!stakes.length && !amount && <p>Положи сюда то, чем готов рискнуть. Можно несколько вещей</p>}
      {stakes.map(item => (
        <button
          className="upg-chip"
          type="button"
          key={keyOf(item)}
          data-kind={item.kind}
          disabled={!!attempt}
          title={`${infoOf(item).name}: убрать`}
          aria-label={`${infoOf(item).name}: убрать`}
          onClick={() => toggleStake(item)}
        >
          <Picture of={infoOf(item)} />
          {!attempt && <i aria-hidden="true">×</i>}
        </button>
      ))}
      {amount > 0 && <span className="upg-chip upg-amount">{resources(amount)}</span>}
    </div>
  );
}

function Portions({ machine: { portions, attempt } }: { machine: Machine }) {
  const most = maxPortions();
  return (
    <div className="upg-portions">
      <button
        className="btn small"
        type="button"
        aria-label="Меньше ресурсов"
        disabled={!!attempt || !portions}
        onClick={() => changePortions(-1)}
      >
        −
      </button>
      <span>{resources(portions * portionSize())}</span>
      <button
        className="btn small"
        type="button"
        aria-label="Больше ресурсов"
        disabled={!!attempt || portions >= most}
        onClick={() => changePortions(1)}
      >
        +
      </button>
    </div>
  );
}

const FULL_TURNS = 6; // оборотов до остановки

function Wheel({ attempt }: { attempt: Attempt | null }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const now = useGameState(upgradeChance);
  const chance = attempt?.chance ?? now;
  useLayoutEffect(() => drawWheel(canvas.current!, chance), [chance]);
  const turn = attempt ? restTurn(attempt.roll, attempt.chance) + FULL_TURNS : 0;
  const style = { '--turn': `${turn}turn`, '--spin': `${UPGRADER.spinMs}ms` } as CSSProperties;
  return (
    <div className="upg-wheel" data-stage={attempt?.stage} style={style}>
      <canvas className="px" aria-hidden="true" ref={canvas} />
      <div className="upg-needle" aria-hidden="true" />
      <div className="upg-chance" role="status">
        <b>{shownPercent(chance)}%</b>
        <span>шанс</span>
      </div>
    </div>
  );
}

// не ноль и не сто, пока это не так на самом деле
const shownPercent = (chance: number) => (chance ? Math.max(1, percent(chance)) : 0);

function Result({ attempt, name }: { attempt: Attempt; name: string }) {
  const { isWon, stakes, levels } = attempt;
  const burnt = [
    ...stakes.map(item => {
      const level = item.kind === 'card' ? (levels[item.id] ?? 0) : 0;
      return infoOf(item).name + (level > 1 ? `, уровень ${level}` : '');
    }),
    ...(attempt.resources ? [resources(attempt.resources)] : []),
  ].join('; ');
  return (
    <div className="upg-result" role="alert">
      <Bits />
      <strong>{isWon ? 'ПОВЕЗЛО!' : 'НЕ ПОВЕЗЛО'}</strong>
      <p>{isWon ? `Ты получаешь: ${name}` : `Сгорело: ${burnt}`}</p>
      <button className="btn primary" type="button" onClick={closeAttempt}>
        {isWon ? 'Забрать' : 'Дальше'}
      </button>
    </div>
  );
}

const BITS = 28;
// конфетти при удаче, пепел при неудаче
const Bits = () => (
  <div className="upg-bits" aria-hidden="true">
    {Array.from({ length: BITS }, (_, i) => (
      <i key={i} style={{ '--i': i, '--x': `${(i * 37) % 100}%` } as CSSProperties} />
    ))}
  </div>
);

const LOW_CHANCE = 0.25;

function mechanicSays(machine: Machine): ReactNode {
  const { attempt, stakes, target, triesLeft } = machine;
  if (attempt?.stage === 'spin') return 'Крутится…';
  if (attempt?.isWon) return 'Поздравляю! Сам в шоке.';
  if (attempt)
    return triesLeft % 2 ? 'Ну… технически она стала легче.' : 'Гарантия закончилась секунду назад.';
  if (!triesLeft) return 'Попытки кончились, машине надо остыть.';
  if (target && !isTargetUseful(target)) return 'Без того, что в ставке, от этой цели толку не будет.';
  const perks = stakeable().filter(item => item.kind !== 'souvenir');
  const isLast = perks.length > 0 && perks.every(item => stakes.some(s => isSame(s, item)));
  if (isLast) return 'А ты точно хочешь поставить последнюю причмочку?';
  const chance = upgradeChance();
  if (chance && chance < LOW_CHANCE)
    return `${plural(shownPercent(chance), 'процент', 'процента', 'процентов')}? Да это почти гарантия!`;
  if (chance) return 'При неудаче всё, что в ставке, сгорит.';
  return 'Слева клади, что не жалко. Справа выбирай, что хочется.';
}
