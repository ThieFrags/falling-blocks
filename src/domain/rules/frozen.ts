/** стоит ли игра */
import { stage } from '../ports/ports';
import { run } from '../state/state';

// викторина или большой эффект: управление у игрока на это время забрано
export const isFrozen = () => !!run.trivia || stage.isBlocking();
