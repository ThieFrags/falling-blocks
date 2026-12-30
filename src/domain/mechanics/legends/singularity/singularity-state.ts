/** Сингулярность: состояние боя и события, договор между логикой и картинкой */
import type { Point } from '../../../types';
import type { Battle } from '../../../arena/battle';
import type { Direction } from '../../../arena/direction';
import type { MovedBlock, PlacedBlock } from '../../../arena/field';
import type { Flyer } from '../../../arena/flight';
import type { QueuedPiece } from '../../../arena/piece-queue';
import type { Core } from '../../../arena/mechanics/core-body';

// четверть оборота: 1 по часовой, −1 против
export type Quarter = 1 | -1;

export type ThreatKind = 'inhale' | 'gulp' | 'spin' | 'grow';
export interface Threat {
  kind: ThreatKind;
  left: number; // фигур до удара
  dir?: Direction; // какую грань съест
  quarter?: Quarter; // куда повернёт постройку
}

// …Charging и shellClosed: подготовка, поле ещё старое. Остальное: удар, поле уже новое,
// а то, чего на нём больше нет, лежит в событии. Сколько бой ждёт, написано в SINGULARITY.ms
export type SingularityEvent =
  | { kind: 'faceReady'; dir: Direction; cells: Point[] }
  | { kind: 'faceDischarged'; faces: { dir: Direction; blocks: PlacedBlock[] }[]; moves: MovedBlock[] }
  | { kind: 'dischargeRefused' }
  | { kind: 'eyeOpened'; cell: Point; dir: Direction }
  | { kind: 'eyeClosed'; cell: Point; dir: Direction }
  | { kind: 'eyeHit'; cell: Point; dir: Direction }
  | { kind: 'shellClosed'; cells: Point[] }
  | { kind: 'shellBurst'; blocks: PlacedBlock[]; wave: number }
  | { kind: 'pulled'; reason: 'vacuum' | 'inhale'; moves: MovedBlock[] }
  | { kind: 'missSwallowed'; blocks: PlacedBlock[]; healed: number }
  | { kind: 'marked'; marks: number; charge: number; gained: boolean }
  | { kind: 'entryTurned'; from: Flyer; to: Flyer; quarter: Quarter }
  | { kind: 'turnRefused'; reason: 'noCharge' | 'blocked' }
  | { kind: 'holdRefused' }
  | { kind: 'rescueOpened'; piece: QueuedPiece; dirs: Direction[] }
  | { kind: 'rescueClosed'; isSaved: boolean }
  | { kind: 'threatened'; threat: Threat }
  | { kind: 'threatTicked'; threat: Threat }
  | { kind: 'threatDropped'; threat: Threat }
  | { kind: 'drifted'; from: Flyer; to: Flyer }
  | { kind: 'inhaleCharging' }
  | { kind: 'gulpCharging'; dir: Direction }
  | { kind: 'gulped'; dir: Direction; eaten: PlacedBlock[]; moves: MovedBlock[]; healed: number }
  | { kind: 'choked'; dir: Direction; blocks: PlacedBlock[]; moves: MovedBlock[] }
  | { kind: 'spinCharging'; quarter: Quarter }
  | { kind: 'spun'; quarter: Quarter; moves: MovedBlock[]; eye: { from: Point; to: Point } | null }
  | { kind: 'grew'; from: Core; to: Core; absorbed: PlacedBlock[] }
  | { kind: 'courseReversed'; step: Quarter; pieceId: number };

export interface SingularityBattle extends Battle<SingularityEvent> {
  core: Core;
  course: { step: Quarter; last: Direction; repeats: number; made: number }; // порядок сторон входа
  eye: { cell: Point; dir: Direction; left: number } | null; // left: фигур до закрытия
  eyeRest: number;
  charge: number; // готовых поворотов входа
  marks: number; // разряженных граней до следующего
  threat: Threat | null;
  threatStep: number; // какая угроза по счёту в этой стадии
  rest: number; // фигур передышки
  rescue: { left: number; dirs: Direction[] } | null; // вход занят, ждём поворота; left в мс
  driftTime: number;
  fed: number; // ещё столько фигур ядро не втягивает промахи
}
