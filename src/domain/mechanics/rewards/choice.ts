/** выбор карточки, реликвии или двери */
import type { Choice, ChoiceOption } from '../../types';
import { REROLL_PRICE } from '../../config/modes/rogue-rewards';
import { emit } from '../../events/events';
import { choice, game, input, run, upgrader } from '../../state/state';
import { priceFloor } from '../../rules/run-floors';
import { payAny, stockTotal } from '../tools/stock';

// что сейчас на выбор, лежит в choice.open
export function openChoice(next: Choice) {
  choice.open = next;
  game.state = 'choice';
  input.dirs = [];
  input.soft = false;
  emit('choiceOpened');
}

export function closeChoice() {
  choice.open = null;
  upgrader.open = null;
  emit('choiceClosed');
}

export const affordable = (o: ChoiceOption) => !o.price || stockTotal() >= o.price;

// ресурсы копятся быстрее с каждым этажом, поэтому и цены растут вместе с ним
export const rerollPrice = () => (run.freeRolls ? 0 : Math.ceil(REROLL_PRICE * priceFloor()));
export const canReroll = () => stockTotal() >= rerollPrice();

export function pickChoice(i: number) {
  const option = choice.open?.options[i];
  if (!option || !affordable(option)) return;
  closeChoice(); // двойное нажатие не выберет вторую
  emit('sound', 'pick');
  game.state = 'play';
  option.pick();
}

export function rerollChoice() {
  const { open } = choice;
  if (!open?.reroll || !canReroll()) return;
  payAny(rerollPrice());
  run.freeRolls = Math.max(0, run.freeRolls - 1);
  open.options = open.reroll();
  emit('choiceChanged');
}

export function skipChoice() {
  const next = choice.open?.skip;
  if (!next) return;
  closeChoice();
  game.state = 'play';
  next();
}
