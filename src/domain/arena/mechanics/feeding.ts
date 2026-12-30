/** кормление: фигура, заведшая хоть одну клетку в пасть, исчезает целиком */
import type { Point } from '../../types';
import type { AnyBattle } from '../battle';
import { type ArenaField, type PlacedBlock, blocksWhere, takeBlocks } from '../field';
import { flyerCells, landingOf } from '../flight';
import { touches } from './piece-reach';

// проглотит ли, если сбросить прямо сейчас
export const willFeed = ({ field, flyer }: AnyBattle, mouth: Point[]) =>
  Boolean(flyer) && touches(flyerCells(landingOf(field, flyer!)), mouth);

// забрать с поля все блоки уложенной фигуры
export const takePiece = (field: ArenaField, piece: number): PlacedBlock[] =>
  takeBlocks(
    field,
    blocksWhere(field, block => block.piece === piece).map(({ x, y }): Point => [x, y]),
  );
