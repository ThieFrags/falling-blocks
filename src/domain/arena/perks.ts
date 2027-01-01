/** что сборка забега меняет в бою: договор, сами причмочки арена не знает */
import type { Point } from '../types';
import type { AnyBattle, CommonEvent } from './battle';
import type { PlacedBlock } from './field';
import type { Flyer } from './flight';
import type { PickaxeReach } from './mechanics/pickaxe';
import type { PieceQueue, QueuedPiece } from './piece-queue';

export interface BattlePerks {
  spendHeart: () => boolean; // true: поле очищается, бой идёт дальше
  damage: (battle: AnyBattle, points: number, source: string) => number; // удар с прибавками
  seen: (battle: AnyBattle, event: CommonEvent) => void; // событие только что случилось, картинка его ещё не видела
  dress: (piece: QueuedPiece, queue: PieceQueue) => void; // новая фигура в «Дальше»
  landed: (battle: AnyBattle, placed: Point[], flyer: Flyer) => Point[]; // легла, ряды ещё не проверяли; где блоки теперь
  tntLanded: (battle: AnyBattle, flyer: Flyer) => void;
  pickaxeReach: () => PickaxeReach | null; // null: кирки с собой нет
  picked: (battle: AnyBattle, broken: PlacedBlock[]) => void; // кирка из правил боя разбила эти блоки
  moveStarted: (battle: AnyBattle) => void;
  moveFinished: (battle: AnyBattle) => void; // ряды и ответ босса уже позади
  fallShare: () => number; // во сколько раз дольше пауза между рядами
  landingMs: () => number; // сколько фигура ждёт на опоре
  holdsPerPiece: () => number;
}
