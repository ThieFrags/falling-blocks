/** состояние интерфейса, о котором логика не знает */
import type { Achievement, CraftCell, ModeKey } from '../../domain/types';
import { speaker } from '../common/speaker';
import { notifyUi } from './hooks/use-game-state';

export type DialogName = 'patchNotes' | 'awards' | 'bestiary' | 'guide' | 'settings';

// раздел обучения; у «Классики» своего нет, ей хватает «Основ»
export type GuideSection = 'basics' | Exclude<ModeKey, 'classic'>;

export type ScreenName = 'menu' | 'setup' | 'boss' | 'legend' | 'climb' | 'game';

export interface Toast {
  id: number;
  achievement: Achievement;
}

// окно поверх поля: пауза или итоги
export interface Overlay {
  title: string;
  button: string;
  tone: 'pause' | 'dead' | 'won';
  result?: [name: string, value: string | number][];
  isRecord?: boolean;
}

// плашка о событии сбоку от поля
export interface Message {
  id: number;
  text: string;
  isMistake: boolean;
  cells: CraftCell[] | null; // верный рецепт, если ошибка была в крафте
}

export const uiState = {
  screen: null as ScreenName | null, // что на странице; null только до первого меню
  overlay: null as Overlay | null,
  dialog: null as DialogName | null, // окно поверх игры, всегда не больше одного
  // открытое место в обучении, заменяем целиком; hasTabs: можно листать разделы других режимов
  guide: { section: 'basics' as GuideSection, page: 0, hasTabs: false },
  toasts: [] as Toast[], // заменяем целиком, чтобы useGameState заметил перемену
  messages: [] as Message[], // свежая сверху, тоже заменяем целиком
  // оценка нажатия в ритме: новый объект запускает анимацию заново, даже если текст тот же
  verdict: null as { text: string; good: boolean } | null,
};

// Здесь notifyUi зовём сами, не дожидаясь кадра: окно и карточка появляются сразу.
export function openScreen(name: ScreenName) {
  uiState.screen = name;
  uiState.overlay = null;
  notifyUi();
}

export function openDialog(name: DialogName) {
  uiState.dialog = name;
  notifyUi();
}

export function closeDialog() {
  uiState.dialog = null;
  notifyUi();
}

const MESSAGES_AT_ONCE = 3; // больше не помещается сбоку от поля в маленьком окне
let lastMessage = 0;

// Появится со следующим кадром. Повтор того же текста не копится, а показывается заново.
export function showMessage(text: string, about: Partial<Pick<Message, 'isMistake' | 'cells'>> = {}) {
  const others = uiState.messages.filter(message => message.text !== text);
  const message: Message = { id: ++lastMessage, text, isMistake: false, cells: null, ...about };
  uiState.messages = [message, ...others].slice(0, MESSAGES_AT_ONCE);
}

export function removeMessage(id: number) {
  uiState.messages = uiState.messages.filter(message => message.id !== id);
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
