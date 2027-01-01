/** UPGRADER: слева ставка, в центре круг со стрелкой, справа цель */
import { useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import type { Attempt, IconKey, Machine, RiskKey, Stake, UpgradeTarget } from '../../../domain/types';
import { keys, percent, plural, resources } from '../../../domain/common/utils';
import { UPGRADER_RISK } from '../../../domain/config/modes/rogue-upgrader';
import { isLegendary, RELICS, SOUVENIRS, UPGRADES } from '../../../domain/content/cards';
import { RISKS } from '../../../domain/content/risks';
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
  pickRisk,
  pickTarget,
  stopSpin,
  toggleStake,
} from '../../../domain/mechanics/rewards/upgrader';
import { pullLever } from '../../../domain/mechanics/run/doors';
import { reducedMotion } from '../../common/dom';
import { CRUMBLE_MS, crumbsCanvas, crumbsOf, drawCrumbs } from '../../canvas/sprites/crumble';
import { WHEEL_SIZE, drawWheel, lightStep, restTurn } from '../../canvas/sprites/wheel';
import type { WheelMood } from '../../canvas/sprites/wheel';
import { LevelPips } from '../common/level-pips';
import { Picture, PixelIcon } from '../common/picture';
import { useGameState } from '../hooks/use-game-state';
import { useFrame } from '../hooks/use-paint';
import { paintCanvas } from '../../canvas/pixi/page-canvas';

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
const isTop = (item: Stake) => item.kind !== 'souvenir' && isLegendary(item.id);
const keyOf = (item: Stake) => `${item.kind}-${item.id}`;
const levelOf = (item: Stake) => (item.kind === 'card' ? (run.cards[item.id] ?? 0) : 0);
const textOf = (item: Stake, level = levelOf(item)) =>
  item.kind === 'card' ? UPGRADES[item.id].text(level) : infoOf(item).text.toString();

function OpenMachine({ machine }: { machine: Machine }) {
  const { shelf, stakes, target, triesLeft, attempt } = machine;
  const shown = attempt?.stakes ?? stakes,
    isOver = !triesLeft; // запуск один: дальше только к боссу
  return (
    <section
      id="upgrader"
      aria-labelledby="upgraderTitle"
      data-risk={machine.risk}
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
                    isDisabled={isOver || !canStake(item)}
                    onClick={() => toggleStake(item)}
                  />
                ))}
            </div>
            <Portions machine={machine} />
          </div>

          <div className="upg-middle">
            <Wheel machine={machine} />
            <RiskLever machine={machine} />
            <div className="upg-start" data-stage={attempt?.stage}>
              <button
                className="btn primary"
                id="upgraderStart"
                type="button"
                disabled={!canUpgrade()}
                onClick={pullLever}
              >
                {attempt?.stage === 'spin' ? 'Крутится…' : isOver ? 'Машина остывает' : 'Дёрнуть рычаг'}
              </button>
              <i className="upg-lever" aria-hidden="true" />
            </div>
          </div>

          <div className="upg-side">
            <h3>Цель</h3>
            <div
              className="upg-slot upg-target"
              data-kind={target?.kind}
              data-legendary={(target && isTop(target)) || undefined}
            >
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
                  isDisabled={isOver || !isTargetUseful(item)}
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
            className={isOver && !attempt ? 'btn primary' : 'btn'}
            id="upgraderLeave"
            type="button"
            disabled={!!attempt}
            onClick={leaveUpgrader}
          >
            К боссу
          </button>
        </div>
        {attempt?.stage === 'done' && <Result attempt={attempt} target={target} />}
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
      data-legendary={isTop(item) || undefined}
      aria-pressed={isPicked}
      disabled={isDisabled}
      title={`${name}${isTop(item) ? ' (легендарная)' : ''}: ${textOf(item, level)}`}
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
  const isLost = attempt?.stage === 'done' && !attempt.isWon;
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
          {isLost ? <Crumbling of={infoOf(item)} /> : <Picture of={infoOf(item)} />}
          {!attempt && <i aria-hidden="true">×</i>}
        </button>
      ))}
      {amount > 0 && <span className="upg-chip upg-amount">{resources(amount)}</span>}
    </div>
  );
}

// вещь осыпается один раз; без анимаций её просто нет
function Crumbling({ of }: { of: { icon: IconKey } }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [crumbs] = useState(() => crumbsOf(of.icon, 'l'));
  const startedAt = useRef<number | null>(null);
  useFrame(time => {
    startedAt.current ??= time;
    const ms = reducedMotion() ? CRUMBLE_MS : time - startedAt.current;
    paintCanvas(canvas.current!, c => drawCrumbs(c, crumbs, ms));
  });
  return <canvas {...crumbsCanvas(crumbs)} className="px upg-crumbs" aria-hidden="true" ref={canvas} />;
}

function Portions({ machine: { portions, triesLeft } }: { machine: Machine }) {
  const most = maxPortions();
  return (
    <div className="upg-portions">
      <button
        className="btn small"
        type="button"
        aria-label="Меньше ресурсов"
        disabled={!triesLeft || !portions}
        onClick={() => changePortions(-1)}
      >
        −
      </button>
      <span>{resources(portions * portionSize())}</span>
      <button
        className="btn small"
        type="button"
        aria-label="Больше ресурсов"
        disabled={!triesLeft || portions >= most}
        onClick={() => changePortions(1)}
      >
        +
      </button>
    </div>
  );
}

const FULL_TURNS = 7, // оборотов до остановки
  TRAIL = [1, 2, 3], // тени за стрелкой
  TRAIL_MS = 14,
  SLIDE_MS = 260; // за сколько зелёный сектор доезжает до нового шанса

const moodOf = ({ attempt, triesLeft }: Machine): WheelMood =>
  attempt?.stage === 'spin'
    ? 'spin'
    : attempt
      ? attempt.isWon
        ? 'won'
        : 'lost'
      : triesLeft
        ? 'idle'
        : 'cold';

function Wheel({ machine }: { machine: Machine }) {
  const { attempt, risk, target } = machine;
  const canvas = useRef<HTMLCanvasElement>(null);
  const slide = useRef({ chance: 0, from: 0, to: 0, since: 0, drawn: '' });
  const now = useGameState(() => upgradeChance());
  const chance = attempt?.chance ?? now;
  const mood = moodOf(machine);
  useFrame(time => {
    const s = slide.current;
    if (s.to !== chance) Object.assign(s, { from: s.chance, to: chance, since: time });
    const t = reducedMotion() ? 1 : Math.min(1, Math.max(0, time - s.since) / SLIDE_MS);
    s.chance = s.from + (s.to - s.from) * (1 - (1 - t) ** 2);
    const step = reducedMotion() ? 0 : lightStep(mood, time);
    const key = [s.chance.toFixed(3), mood, risk, step].join();
    if (key === s.drawn) return;
    s.drawn = key;
    paintCanvas(canvas.current!, c => drawWheel(c, { chance: s.chance, mood, risk, step }));
  });
  const turn = attempt ? restTurn(attempt.roll, attempt.chance) + FULL_TURNS : 0;
  const style = { '--turn': `${turn}turn`, '--spin': `${UPGRADER_RISK[risk].spinMs}ms` } as CSSProperties;
  const isWon = mood === 'won' && target;
  return (
    <div className="upg-wheel" data-stage={attempt?.stage} style={style}>
      {isWon && <div className="upg-rays" data-legendary={isTop(target) || undefined} aria-hidden="true" />}
      <canvas width={WHEEL_SIZE} height={WHEEL_SIZE} className="px" aria-hidden="true" ref={canvas} />
      {attempt?.stage === 'spin' &&
        TRAIL.map(i => (
          <div
            className="upg-needle upg-trail"
            key={i}
            style={{ animationDelay: `${i * TRAIL_MS}ms`, opacity: 0.4 / i }}
            aria-hidden="true"
          />
        ))}
      <div className="upg-needle" aria-hidden="true" />
      {isWon ? (
        <div className="upg-prize" aria-hidden="true">
          <Picture of={infoOf(target)} />
        </div>
      ) : (
        <div className="upg-chance" role="status">
          <b>{shownPercent(chance)}%</b>
          <span>шанс</span>
        </div>
      )}
    </div>
  );
}

// не ноль и не сто, пока это не так на самом деле
const shownPercent = (chance: number) => (chance ? Math.max(1, percent(chance)) : 0);

// рычаг риска: чем дальше, тем меньше зелёного и больше награда
function RiskLever({ machine: { risk, attempt, triesLeft } }: { machine: Machine }) {
  const isLocked = !!attempt || !triesLeft;
  return (
    <div className="upg-risk" data-risk={risk}>
      <div className="upg-risk-keys" role="group" aria-label="Рычаг риска">
        {keys(RISKS).map((key, i) => (
          <RiskButton
            key={key}
            risk={key}
            index={i}
            isPicked={key === risk}
            isDisabled={isLocked}
            played={attempt?.chance}
          />
        ))}
      </div>
      <p className="upg-risk-text">
        {triesLeft || attempt ? RISKS[risk].text : 'Запуск был один'}
        <span>
          {triesLeft || attempt ? 'Неудача: ставка сгорит' : 'Машина может встретиться на другом этаже'}
        </span>
      </p>
    </div>
  );
}

interface RiskButtonProps {
  risk: RiskKey;
  index: number;
  isPicked: boolean;
  isDisabled: boolean;
  played?: number; // шанс идущего запуска: ставки уже нет, посчитать его заново нельзя
}
function RiskButton({ risk, index, isPicked, isDisabled, played }: RiskButtonProps) {
  const now = useGameState(() => shownPercent(upgradeChance(risk)));
  const chance = played === undefined ? now : isPicked ? shownPercent(played) : 0;
  return (
    <button
      type="button"
      data-risk={risk}
      aria-pressed={isPicked}
      disabled={isDisabled}
      title={`${RISKS[risk].text}. Клавиша ${index + 1}`}
      onClick={() => pickRisk(risk)}
    >
      {RISKS[risk].name}
      <b>{chance ? `${chance}%` : '—'}</b>
    </button>
  );
}

function Result({ attempt, target }: { attempt: Attempt; target: UpgradeTarget | null }) {
  const { isWon, stakes, levels, bonus } = attempt;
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
      <p>{isWon && target ? `Ты получаешь: ${infoOf(target).name}` : `Сгорело: ${burnt}`}</p>
      {isWon && bonus && (
        <p className="upg-bonus">
          <Picture of={infoOf(bonus)} />
          <span>
            И ещё: {infoOf(bonus).name}
            {bonus.kind === 'card' && ', плюс уровень'}
          </span>
        </p>
      )}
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
  const { attempt, stakes, target, triesLeft, risk } = machine;
  if (attempt?.stage === 'spin') return risk === 'allIn' ? 'Я на это смотреть не могу!' : 'Крутится…';
  if (attempt?.isWon) return 'Поздравляю! Сам в шоке.';
  if (attempt)
    return attempt.stakes.length > 1
      ? 'Гарантия закончилась секунду назад.'
      : 'Ну… технически она стала легче.';
  if (!triesLeft) return 'Один запуск за визит. Машине надо остыть.';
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
