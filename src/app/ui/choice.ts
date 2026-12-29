/** выбор карточки или двери открылся, сменился, закрылся */
import { notifyUi } from './hooks/use-game-state';

// Что на выбор, лежит в choice.open. Обновляем сразу: вторая цифра подряд не должна попасть в старый набор.
export const showChoice = notifyUi;

export function hideChoice() {
  notifyUi();
  (document.activeElement as HTMLElement | null)?.blur();
}
