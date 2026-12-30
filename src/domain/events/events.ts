/** события игры: о чём логика сообщает картинке, звуку и окнам */
import type {
  Achievement,
  CraftCell,
  Matrix,
  HeldPiece,
  Point,
  ThrowKind,
  ToolKey,
  VoiceMood,
} from '../types';

export type SoundCue =
  | 'thud'
  | 'boom'
  | 'doom'
  | 'lose'
  | 'prank'
  | 'deflect'
  | 'win'
  | 'magnet'
  | 'hiss'
  | 'purr'
  | 'click'
  | 'pick';

// Только последствия: кто слушает и слушает ли вообще, на ход партии не влияет.
// Очки, урон и проигрыш вызываются напрямую, там важен порядок.
// Чтобы обновить панели, событие не нужно: интерфейс сам перечитывает состояние каждый кадр.
// Обработчики работают сразу, внутри emit: клетки, которые вот-вот исчезнут, ещё на поле.
export interface GameEvents {
  // надписи
  bonus: string;
  penalty: { title: string; effects: string[] }; // ярость босса за викторину без ответов
  mistake: { text: string; cells: CraftCell[] | null };
  judge: { text: string; good: boolean };
  achievement: Achievement;
  // поле
  rowsCleared: number[];
  sparks: Point[];
  blast: number;
  pieceSlammed: { m: Matrix; x: number; from: number; to: number };
  sound: SoundCue;
  // забег
  furyReady: void;
  furyStarted: void;
  heartLost: void;
  rhythmDropped: void;
  runFinished: { won: boolean; record: boolean };
  // босс
  bossMood: VoiceMood;
  bossNumber: { text: string; color: string };
  itemLanded: ThrowKind;
  boxOpened: { x: number; y: number; inHold: boolean }; // коробка Гада: где была на поле
  rootGrew: number; // корень Баобабыча поднял столбец
  heldReturned: HeldPiece; // Бабиздюля вернула фигуру в Hold
  petrified: Point[]; // фигура окаменела
  shorted: ToolKey | 'hold'; // Вольт отключил
  // вопросы, карточки
  quizOpened: void;
  quizClosed: void;
  choiceOpened: void;
  choiceChanged: void;
  choiceClosed: void;
  // партия
  matchReset: void;
  matchStarted: void;
  paused: void;
  gameOver: { record: boolean };
  victory: string;
  menuOpened: void;
  setupOpened: void;
  battleOpened: void;
  legendOpened: void;
  climbOpened: void;
  themeChanged: void;
}

// обработчик обязателен для каждого события: забытый не даст собрать проект
export type Listeners = { [K in keyof GameEvents]: (data: GameEvents[K]) => void };
let listeners: Partial<Listeners> = {};

// один раз при запуске, см. composition/listeners; в тестах правил никто не слушает
export const listen = (table: Listeners) => {
  listeners = table;
};

export function emit<K extends keyof GameEvents>(
  name: K,
  ...[data]: GameEvents[K] extends void ? [] : [GameEvents[K]]
) {
  listeners[name]?.(data as GameEvents[K]);
}
