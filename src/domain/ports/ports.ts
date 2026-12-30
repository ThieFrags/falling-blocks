/** что логике нужно снаружи: сцена, звук, хранилище, часы */
import type { Boss, BossKey, Cell, TrackKey } from '../types';

// Большие эффекты. Те, кого ждёт ход игры, получают продолжение вторым аргументом play:
// оно сработает в свой момент (плашка закрылась, лазер ударил, волна накрыла поле).
export type Cue =
  | { kind: 'banner'; title: string; text: string }
  | { kind: 'stop'; title: string; effects: string[]; isLong: boolean } // знак за пропущенный вопрос
  | { kind: 'bossIntro'; boss: Boss }
  | { kind: 'bossPhase'; boss: BossKey; isNew: boolean } // isNew: показать объяснение
  | { kind: 'bossDeath' }
  | { kind: 'laser' }
  | { kind: 'rainbow' }
  | { kind: 'dynamite'; x: number; y: number; colors: Cell[] }
  | { kind: 'pickaxe'; x: number; y: number }
  | { kind: 'tsunami' }
  | { kind: 'cart'; rows: number[] }
  | { kind: 'burst'; x: number; y: number; size: number }
  | { kind: 'rewind' }
  | { kind: 'spin'; ms: number }; // стрелка UPGRADER

export interface Stage {
  play(cue: Cue, next?: () => void): void;
  isBlocking(): boolean; // идёт эффект, на время которого игра стоит
  clear(): void;
}

export interface Sound {
  unlock(): void; // браузер разрешает звук только после нажатия
  setTrack(track: TrackKey): void; // фоновая музыка с начала
  // песня «Ритмики»; места в долях, время по часам clock
  loadSong(): void;
  startSong(bar: number, bpm: number): void;
  stopSong(): void;
  updateSong(bpm: number, layers: number): void;
  songPosition(ms: number): number | null;
  beatMs(): number;
}

export interface Storage {
  load(key: string): string | null;
  save(key: string, value: string): void;
}

export interface Clock {
  now(): number;
}

export interface Ports {
  stage: Stage;
  sound: Sound;
  storage: Storage;
  clock: Clock;
}

export let stage: Stage;
export let sound: Sound;
export let storage: Storage;
export let clock: Clock;

// один раз до старта игры: в игре это делает composition/create-game, в тестах tests/headless
export function connectPorts(ports: Ports) {
  ({ stage, sound, storage, clock } = ports);
}
