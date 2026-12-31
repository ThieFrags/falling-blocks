/** стоит ли игра */
import { stage } from '../ports/ports';

// большой эффект: управление у игрока на это время забрано
export const isFrozen = () => stage.isBlocking();
