/** бой на арене: состояние, здоровье, события и отложенные шаги */
import type { Point } from '../types';
import type { ArenaField, PlacedBlock } from './field';
import type { Flyer } from './flight';
import type { PieceQueue } from './piece-queue';

// События общие для всех боссов. Свои босс описывает рядом с собой и передаёт в Battle<СвоиСобытия>.
// Картинка узнаёт о происходящем только из них
export type CommonEvent =
  | { kind: 'spawned'; flyer: Flyer }
  | { kind: 'slammed'; from: Flyer; to: Flyer } // сброс: откуда и куда
  | { kind: 'locked'; cells: Point[]; look: string }
  | { kind: 'cleared'; blocks: PlacedBlock[]; lines: number } // блоки, которых на поле уже нет
  | { kind: 'damaged'; points: number; source: string; at: Point | null }
  | { kind: 'phase'; phase: number }
  | { kind: 'rescued'; blocks: PlacedBlock[] } // поле очистили сердце в забеге или бессмертие на стенде
  | { kind: 'won' }
  | { kind: 'lost'; blocks: PlacedBlock[] };

// Отложенный шаг: пока такие есть, фигура стоит и клавиши не действуют. ms: сколько ждать до run
export interface Step {
  ms: number;
  run: () => void;
}

// flight: фигура в полёте, resolve: легла, ход босса, ready: можно выпускать следующую
type Stage = 'flight' | 'resolve' | 'ready';

export interface Battle<E = never> {
  field: ArenaField;
  flyer: Flyer | null;
  queue: PieceQueue;
  stage: Stage;
  hp: number;
  maxHp: number;
  phase: number; // номер в Legend.phases, с нуля
  status: 'play' | 'won' | 'lost';
  moves: number; // уложено фигур
  events: (CommonEvent | E)[]; // копит логика, забирает картинка: drainEvents
  steps: Step[];
  fallTime: number;
  landTime: number;
  landMoves: number;
  isImmortal: boolean; // только для стенда
  spendHeart: (() => boolean) | null; // в забеге: потратить сердце; true: поле очищается, бой идёт дальше
}
// для общих функций, которым чужие события не мешают
// eslint-disable-next-line typescript/no-explicit-any -- состояние любого босса
export type AnyBattle = Battle<any>;

export const emit = <E>(battle: Battle<E>, event: CommonEvent | E) => void battle.events.push(event);

export function drainEvents<E>(battle: Battle<E>) {
  const { events } = battle;
  battle.events = [];
  return events;
}

// Сделать run через ms, а до тех пор держать бой: столько длится анимация. Шаги идут друг за другом
export const after = (battle: AnyBattle, ms: number, run: () => void = () => {}) =>
  void battle.steps.push({ ms, run });

// at: куда попали, в клетках поля; там всплывёт цифра
export function hit(battle: AnyBattle, points: number, source: string, at: Point | null = null) {
  if (battle.status !== 'play' || points <= 0) return;
  battle.hp = Math.max(0, battle.hp - Math.round(points));
  emit(battle, { kind: 'damaged', points: Math.round(points), source, at });
  if (battle.hp > 0) return;
  battle.status = 'won';
  battle.steps = [];
  battle.flyer = null;
  emit(battle, { kind: 'won' });
}
