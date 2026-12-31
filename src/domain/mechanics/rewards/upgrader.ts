/** UPGRADER: поставить вещи, запустить стрелку, забрать выигрыш */
import type { Machine, RiskKey, Stake, UpgradeTarget } from '../../types';
import { dice, shuffle } from '../../common/random';
import { UPGRADER, UPGRADER_RISK } from '../../config/modes/rogue-upgrader';
import { isLegendary, UPGRADES } from '../../content/cards';
import { RISKS } from '../../content/risks';
import { emit } from '../../events/events';
import { stage } from '../../ports/ports';
import { game, input, run, upgrader } from '../../state/state';
import { isUseful } from '../../rules/perks';
import { canStake, isSackNeeded, isSame, portionSize, stakeable, upgradeChance } from '../../rules/upgrader';
import { startRunBoss } from '../run/run-boss';
import { payAny, stockTotal } from '../tools/stock';
import { freeRelics, openUpgrades, takeRelic } from './rewards';
import { loseSouvenir } from './souvenirs';

// Комната без боя, как лавка. Партия стоит в состоянии choice, в upgrader.open всё, что видно на экране:
// объект каждый раз новый, по нему интерфейс замечает перемены
export function openUpgrader() {
  const cards = openUpgrades()
    .filter(id => id !== 'heart')
    .slice(0, UPGRADER.shelf.cards)
    .map((id): UpgradeTarget => ({ kind: 'card', id }));
  const relics = freeRelics()
    .slice(0, UPGRADER.shelf.relics)
    .map((id): UpgradeTarget => ({ kind: 'relic', id }));
  show({
    shelf: [...cards, ...relics],
    stakes: [],
    portions: 0,
    target: null,
    risk: 'calm',
    triesLeft: UPGRADER.tries,
    attempt: null,
  });
  emit('choiceOpened');
}

function show(machine: Machine) {
  game.state = 'choice';
  input.dirs = [];
  input.soft = false;
  upgrader.open = machine;
}

function change(part: Partial<Machine>) {
  upgrader.open = { ...upgrader.open!, ...part };
  emit('choiceChanged');
}

// пока крутится стрелка и висит итог, ничего не переложить
const isIdle = () => !!upgrader.open && !upgrader.open.attempt;

export function toggleStake(item: Stake) {
  if (!isIdle()) return;
  const { stakes } = upgrader.open!,
    rest = stakes.filter(s => !isSame(s, item));
  if (rest.length === stakes.length) {
    if (canStake(item) && stakeable().some(s => isSame(s, item))) change({ stakes: [...stakes, item] });
    return;
  }
  // забрал редкую обратно, и без мешка им снова тесно: мешок возвращается тоже
  change({ stakes: isSackNeeded(rest) ? rest.filter(s => s.id !== 'sack') : rest });
}

export const maxPortions = () => Math.floor(stockTotal() / portionSize());

export function changePortions(by: number) {
  if (!isIdle()) return;
  const portions = Math.max(0, Math.min(maxPortions(), upgrader.open!.portions + by));
  if (portions !== upgrader.open!.portions) change({ portions });
}

export function pickTarget(target: UpgradeTarget) {
  if (isIdle()) change({ target });
}

export function pickRisk(risk: RiskKey) {
  if (isIdle() && upgrader.open!.triesLeft) change({ risk });
}

export const canUpgrade = () => isIdle() && upgrader.open!.triesLeft > 0 && upgradeChance() > 0;

// Исход решён и ставка списана сразу: двойной клик и пропуск анимации ничего не меняют.
// Одно число даёт и исход, и место на круге, где встанет стрелка
export function startUpgrade() {
  if (!canUpgrade()) return;
  const { stakes, portions, triesLeft, risk, shelf, target } = upgrader.open!,
    chance = upgradeChance(),
    roll = dice();
  const resources = portions * portionSize();
  const levels = Object.fromEntries(
    stakes.flatMap(s => (s.kind === 'card' ? [[s.id, run.cards[s.id] ?? 0]] : [])),
  );
  burn(stakes, resources);
  const bonus = drawBonus(RISKS[risk].bonus, shelf, target!);
  change({
    stakes: [],
    portions: 0,
    triesLeft: triesLeft - 1,
    attempt: { stage: 'spin', chance, roll, isWon: roll < chance, stakes, resources, levels, bonus },
  });
  stage.play({ kind: 'spin', ms: UPGRADER_RISK[risk].spinMs }, stopSpin);
}

// Что выпадет вместе с целью. Ставка уже сгорела, поэтому вещь, которой нужен сгоревший сувенир, не попадётся.
// Легендарные в бонус не идут; подходящих редких на полке нет: вместо них уровень обычной
function drawBonus(kind: UpgradeTarget['kind'] | null, shelf: UpgradeTarget[], target: UpgradeTarget) {
  if (!kind) return null;
  const relics = shuffle(
    shelf.filter(t => t.kind === 'relic' && !isSame(t, target) && isUseful(t.id) && !isLegendary(t.id)),
  );
  if (kind === 'relic' && relics.length) return relics[0];
  const id = openUpgrades().find(card => card !== 'heart' && !isSame({ kind: 'card', id: card }, target));
  return id ? ({ kind: 'card', id } satisfies UpgradeTarget) : null;
}

function burn(stakes: Stake[], resources: number) {
  for (const item of stakes) {
    if (item.kind === 'card') delete run.cards[item.id];
    else if (item.kind === 'relic') run.relics = run.relics.filter(id => id !== item.id);
    else loseSouvenir(item.id);
  }
  payAny(resources);
}

// стрелка встала сама или игрок не стал ждать
export function stopSpin() {
  const attempt = upgrader.open?.attempt;
  if (attempt?.stage !== 'spin') return;
  stage.clear();
  change({ attempt: { ...attempt, stage: 'done' } });
  emit('sound', attempt.isWon ? 'win' : 'lose');
}

// итог прочитан: выигрыш в сборку, машина снова свободна
export function closeAttempt() {
  const machine = upgrader.open;
  if (machine?.attempt?.stage !== 'done') return;
  const { target, shelf, attempt } = machine;
  const next: Machine = { ...machine, attempt: null };
  if (!attempt.isWon || !target) {
    change(next);
    return;
  }
  const { bonus } = attempt,
    prizes = bonus ? [target, bonus] : [target];
  Object.assign(next, { target: null, shelf: shelf.filter(t => !prizes.some(p => isSame(p, t))) });
  upgrader.open = null; // мест для редкой может не быть: тогда сначала вопрос, что выбросить
  const back = () => {
    show(next);
    emit('choiceChanged');
  };
  // цель сразу до последнего уровня, бонус на один
  takePrize(target, ALL_LEVELS, () => (bonus ? takePrize(bonus, 1, back) : back()));
}

const ALL_LEVELS = Infinity;
function takePrize(prize: UpgradeTarget, levels: number, next: () => void) {
  if (prize.kind === 'relic') return takeRelic(prize.id, next);
  run.cards[prize.id] = Math.min(UPGRADES[prize.id].max, (run.cards[prize.id] ?? 0) + levels);
  next();
}

export function leaveUpgrader() {
  if (isIdle()) startRunBoss(); // экран закроет closeChoice
}
