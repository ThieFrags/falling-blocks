/** что летит и взрывается прямо сейчас */
import type { Boss, BossKey, HeldPiece, Point } from '../../../domain/types';

// искра летит, вспышка стоит на месте и расходится
export interface Spark {
  flash?: false;
  px: number;
  py: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  r: number;
  g: number;
  col?: string;
}
export interface Flash {
  flash: true;
  px: number;
  py: number;
  life: number;
  max: number;
  size?: number;
  col?: string;
}

// Взрывы, которые рисует только видеокарта. life убывает от max до нуля
interface Lasting {
  px: number;
  py: number;
  life: number;
  max: number;
}
interface Flying extends Lasting {
  vx: number;
  vy: number;
  r: number;
}
export type Blast =
  | (Flying & { kind: 'shard'; turn: number; spin: number; color: string })
  | (Flying & { kind: 'puff' })
  | (Lasting & { kind: 'band'; color: string }) // вспышка вдоль ряда
  | (Lasting & { kind: 'ring'; reach: number; color: string })
  | (Lasting & { kind: 'wave'; reach: number; power: number }); // сдвигает блоки, сама не видна

// пиксель рассыпавшегося босса
export interface AshPixel {
  x: number;
  y: number;
  vx: number;
  vy: number;
  swirl: number;
  delay: number;
  life: number;
  rgb: string;
}

// что каждому шоу нужно для рисования
type NoData = Record<string, never>;
export interface ShowData {
  laser: NoData;
  rainbow: NoData;
  burst: NoData;
  rewind: NoData;
  dynamite: { x: number; y: number; s: number };
  pickaxe: {
    x: number;
    y: number;
    s: number;
    cracks: number[][][];
    sprite: HTMLCanvasElement;
    struck: number;
  };
  tsunami: { end: number };
  bossIntro: { sprite: HTMLCanvasElement; b: Boss; round: string; look: BossKey; landed?: boolean };
  bossPhase: { key: BossKey; isNew: boolean; sprite: HTMLCanvasElement };
  zap: { x: number; y: number; toX: number; toY: number };
  bossDeath: { x: number; y: number; w: number; h: number; ashes: AshPixel[] };
  banner: { title: string; text: string };
  stop: { title: string; effects: string[] };
  spin: { clicks: number };
  cart: { rows: number[]; sprite: HTMLCanvasElement; tnt: HTMLCanvasElement };
}
export type ShowKind = keyof ShowData;

// осколки и кольца взрывов внутри шоу
export interface Bit {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  r: number;
  color: string;
  g: number;
  grow: number;
}
export interface Ring {
  x: number;
  y: number;
  life: number;
  max: number;
  size: number;
}

// рисовальщики общих частей (взрывы, осколки) берут шоу любого вида
export interface Show<K extends ShowKind = any> {
  kind: K;
  dur: number;
  hitAt: number;
  data: ShowData[K];
  blocking: boolean; // останавливает игру
  start: number;
  t: number;
  done: boolean;
  bits: Bit[];
  rings: Ring[];
  timer: number;
  onHit?(show: Show<K>): void; // в момент hitAt
  onEnd?(): void;
}
export interface Fx {
  particles: (Spark | Flash)[];
  blasts: Blast[];
  shows: Show[];
  rainbowUntil: number;
  rootAt: number; // когда корень вырос в последний раз
  returned: { piece: HeldPiece; start: number } | null; // фигура летит обратно в Hold
  stone: { cells: Point[]; start: number } | null; // фигура каменеет
  box: { x: number; y: number; inHold: boolean; start: number } | null; // коробка открылась
}

// эффекты
export const fx: Fx = {
  particles: [],
  blasts: [],
  shows: [],
  rainbowUntil: 0,
  rootAt: 0,
  returned: null,
  stone: null,
  box: null,
};
