/** события игры: о чём логика сообщает картинке, звуку и окнам */
import type { Achievement, CraftCell, Hint, Matrix, Point, ThrowKind, VoiceMood } from '../types';

export type SoundCue =
  'thud' | 'boom' | 'doom' | 'prank' | 'deflect' | 'win' | 'magnet' | 'hiss' | 'purr' | 'click' | 'pick';

// Только последствия: кто слушает и слушает ли вообще, на ход партии не влияет.
// Очки, урон и проигрыш вызываются напрямую, там важен порядок.
// Обработчики работают сразу, внутри emit: клетки, которые вот-вот исчезнут, ещё на поле.
export interface GameEvents {
  // надписи
  bonus: string;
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
  runChanged: void;
  runFinished: { won: boolean; record: boolean };
  inventoryChanged: void;
  // босс
  bossMood: VoiceMood;
  bossNumber: { text: string; color: string };
  bossChanged: void;
  itemLanded: ThrowKind;
  // вопросы, прицел, карточки
  questionAsked: { title: string; text: string };
  craftAsked: void;
  hintsGiven: Hint[];
  quizOpened: void;
  quizClosed: void;
  aimStarted: void;
  aimEnded: void;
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
  battleOpened: void;
  climbOpened: void;
  packSelected: void;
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
