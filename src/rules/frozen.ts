/** стоит ли игра */
import { stage } from '../core/ports';
import { run } from '../core/state';

// викторина или большой эффект: управление у игрока на это время забрано
export const isFrozen = () => !!run.trivia || stage.isBlocking();
