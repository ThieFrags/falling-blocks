/** состояние интерфейса, о котором логика не знает */
import type { Achievement } from '../../domain/types';
import { speaker } from '../common/speaker';

export interface Toast {
  id: number;
  achievement: Achievement;
}

// список заменяем целиком, чтобы useGameState заметил перемену
export const uiState = { toasts: [] as Toast[] };

let lastToast = 0;

export function announceAchievement(achievement: Achievement) {
  uiState.toasts = [...uiState.toasts, { id: ++lastToast, achievement }];
  speaker.play('win');
}

export function removeToast(id: number) {
  uiState.toasts = uiState.toasts.filter(toast => toast.id !== id);
}
