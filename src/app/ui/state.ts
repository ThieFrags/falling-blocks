/** состояние интерфейса, о котором логика не знает */
import type { Achievement } from '../../domain/types';
import { speaker } from '../common/speaker';
import { notifyUi } from './hooks/use-game-state';

export type DialogName = 'patchNotes' | 'awards' | 'guide' | 'settings';

export interface Toast {
  id: number;
  achievement: Achievement;
}

export const uiState = {
  dialog: null as DialogName | null, // окно поверх игры, всегда не больше одного
  guidePage: 0,
  toasts: [] as Toast[], // заменяем целиком, чтобы useGameState заметил перемену
};

// Здесь notifyUi зовём сами, не дожидаясь кадра: окно и карточка появляются сразу.
export function openDialog(name: DialogName) {
  uiState.dialog = name;
  notifyUi();
}

export function closeDialog() {
  uiState.dialog = null;
  notifyUi();
}

let lastToast = 0;

export function announceAchievement(achievement: Achievement) {
  uiState.toasts = [...uiState.toasts, { id: ++lastToast, achievement }];
  notifyUi();
  speaker.play('win');
}

export function removeToast(id: number) {
  uiState.toasts = uiState.toasts.filter(toast => toast.id !== id);
  notifyUi();
}
