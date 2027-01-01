/** комната забега: старт, цель, ход */
import type { RewardKind, RoomType } from '../../types';
import { randomInt, shuffle } from '../../common/random';
import { keys } from '../../common/utils';
import { WORKSHOP_POWER } from '../../config/modes/climb-workshop';
import { ELEMENT_PIECES } from '../../config/modes/rogue-elements';
import { RUN_SPEED } from '../../config/modes/rogue-floors';
import { COMBO_ROOM, DIG_ROOM, SMASHED_CELLS_PER_ROW, SURVIVE_ROOM } from '../../config/modes/rogue-rooms';
import { UPGRADES_POWER } from '../../config/modes/rogue-upgrades';
import { BOSSES } from '../../content/bosses';
import {
  FLOOR_CURSES,
  ROOMS,
  comboRoomMoves,
  digRoomRows,
  livingRoomRows,
  rowsRoomRows,
  surviveRoomMs,
  RUN_TRACKS,
} from '../../content/cards';
import { emit } from '../../events/events';
import { sound, stage } from '../../ports/ports';
import { game, run } from '../../state/state';
import { workshop } from '../../rules/climb';
import { difficulty, setSpeedBase } from '../../rules/difficulty';
import { perk } from '../../rules/perks';
import { isLegendFloor } from '../../rules/run-floors';
import { cellsWhere, topRow } from '../../engine/board';
import { hooks } from '../../engine/hooks';
import { collides, remakePiece } from '../../engine/pieces';
import { closeChoice } from '../rewards/choice';
import { burnBottomRows, raiseGarbage } from '../field/garbage';
import { gainResources } from '../tools/stock';
import { keepRolls } from './run-save';

// плашка между комнатами: останавливает игру и передаёт ход дальше
export const banner = (title: string, text: string, next: () => void) =>
  stage.play({ kind: 'banner', title, text }, next);

const LEGEND_THEME = 'tower'; // как у легенд в «Битве»

export function setFloorLook() {
  const isLegend = isLegendFloor(),
    theme = isLegend ? LEGEND_THEME : BOSSES[run.bosses[run.floor - 1]].theme;
  game.theme = theme;
  emit('themeChanged');
  sound.setTrack(RUN_TRACKS[theme] ?? 'retro');
  run.freeRolls = workshop('deck') * WORKSHOP_POWER.deck.freeRerolls;
  if (difficulty().cursed && !isLegend) run.curse = shuffle(keys(FLOOR_CURSES))[0];
}

export const pickRoomType = (except: (RoomType | null)[] = []) => {
  const all: RoomType[] = [
    'rows',
    'dig',
    'survive',
    'combo',
    ...(run.floor >= ELEMENT_PIECES.fromFloor ? (['living'] as const) : []),
  ];
  const kinds = all.filter(k => !except.includes(k));
  return kinds[randomInt(0, kinds.length - 1)];
};

// reward: что ждёт за комнатой; у первой комнаты этажа его нет, за неё всегда причмочка
export function startRoom(type: RoomType, reward: RewardKind | null = null) {
  Object.assign(run, {
    phase: 'room',
    type,
    reward,
    linesAt: game.lines,
    smashed: 0,
    umbrellaUsed: false,
    loopUsed: false,
    isRewound: false,
    siege: SURVIVE_ROOM.firstRowMs,
  });
  const { floors, garbage } = difficulty().run;
  const siegeMs = surviveRoomMs(run.floor, floors);
  const rows = type === 'living' ? livingRoomRows(run.floor) : rowsRoomRows(run.floor, floors);
  run.goal =
    type === 'survive'
      ? { label: 'Держись', left: siegeMs, need: siegeMs }
      : type === 'dig'
        ? { label: 'Мусор', need: 0 }
        : type === 'combo'
          ? { label: 'Особые ходы', need: comboRoomMoves(run.floor, floors), done: 0 }
          : { label: 'Ряды', need: rows };
  setSpeedBase(RUN_SPEED[run.floor - 1]);
  banner(ROOMS[type].name.toUpperCase(), ROOMS[type].text(run.floor, floors), () => {
    if (type === 'dig') {
      const junkRows = digRoomRows(run.floor, floors) + garbage;
      raiseGarbage(Math.max(1, Math.min(junkRows, topRow() - DIG_ROOM.freeRows)));
      run.goal!.need = cellsWhere(c => c === 'junk').length;
    }
    if (perk('broom')) burnBottomRows(perk('broom') * UPGRADES_POWER.broom.rows);
    if (perk('toolbox')) gainResources(perk('toolbox') * UPGRADES_POWER.toolbox.resources);
    recallPiece();
    resumeRun();
  });
}

// первая комната этажа: после загрузки та же самая
export const startFirstRoom = () => startRoom(keepRolls('room', () => pickRoomType()));

// фигура начинает с верха, чтобы пауза между комнатами не сбивала
export function recallPiece() {
  if (game.piece?.tnt) return;
  game.piece = remakePiece(game.piece);
  if (collides(game.piece.m, game.piece.x, game.piece.y)) hooks.toppedOut();
}

export function resumeRun() {
  if (game.state === 'over') return;
  game.state = 'play';
  game.fallTime = 0;
  closeChoice();
}

// 0…1, насколько выполнена цель
export function goalProgress() {
  const g = run.goal;
  if (!g) return 0;
  if (run.type === 'survive') return 1 - (g.left ?? 0) / g.need;
  if (run.type === 'dig') return g.need ? 1 - cellsWhere(c => c === 'junk').length / g.need : 1;
  if (run.type === 'combo') return (g.done ?? 0) / g.need;
  return goalRows() / g.need;
}

// клетки, разбитые взрывами, тоже идут в зачёт: каждые SMASHED_CELLS_PER_ROW как один ряд
export const goalRows = () => game.lines - run.linesAt + Math.floor(run.smashed / SMASHED_CELLS_PER_ROW);

export function noteSmash(cells: number) {
  run.smashed += cells;
  if (run.goal && run.type === 'combo' && cells >= COMBO_ROOM.blastCells)
    run.goal.done = (run.goal.done ?? 0) + 1;
}
