/** комната забега: старт, цель, ход */
import type { RewardKind, RoomType } from '../types';
import { randomInt, shuffle } from '../common/random';
import { keys } from '../common/utils';
import { BOSSES } from '../content/bosses';
import { FLOOR_CURSES, ROOMS, RUN_SPEED, RUN_TRACKS } from '../content/cards';
import { emit } from '../events/events';
import { sound, stage } from '../ports/ports';
import { game, run } from '../state/state';
import { workshop } from '../rules/climb';
import { difficulty, setSpeedBase } from '../rules/difficulty';
import { perk } from '../rules/perks';
import { cellsWhere, topRow } from '../engine/board';
import { hooks } from '../engine/hooks';
import { collides, createPiece } from '../engine/pieces';
import { closeChoice } from './choice';
import { burnBottomRows, raiseGarbage } from './garbage';
import { gainResources } from './stock';

// плашка между комнатами: останавливает игру и передаёт ход дальше
export const banner = (title: string, text: string, next: () => void) =>
  stage.play({ kind: 'banner', title, text }, next);

export function setFloorLook() {
  const theme = BOSSES[run.bosses[run.floor - 1]].theme;
  game.theme = theme;
  emit('themeChanged');
  sound.setTrack(RUN_TRACKS[theme] ?? 'retro');
  run.freeRolls = workshop('deck');
  if (difficulty().cursed) run.curse = shuffle(keys(FLOOR_CURSES))[0];
  emit('runChanged');
}

export const pickRoomType = (except: (RoomType | null)[] = []) => {
  const all: RoomType[] = [
    'rows',
    'dig',
    'survive',
    'combo',
    ...(run.floor > 1 ? (['living'] as const) : []),
  ];
  const kinds = all.filter(k => !except.includes(k));
  return kinds[randomInt(0, kinds.length - 1)];
};

export function startRoom(type: RoomType, reward: RewardKind) {
  Object.assign(run, {
    phase: 'room',
    type,
    reward,
    linesAt: game.lines,
    smashed: 0,
    umbrellaUsed: false,
    siege: 6000,
  });
  const rows = (type === 'living' ? 3 : 5) + run.floor;
  run.goal =
    type === 'survive'
      ? { label: 'Держись', left: 50000, need: 50000 }
      : type === 'dig'
        ? { label: 'Мусор', need: 0 }
        : type === 'combo'
          ? { label: 'Особые ходы', need: 3 + (run.floor >> 2), done: 0 }
          : { label: 'Ряды', need: rows };
  setSpeedBase(RUN_SPEED[run.floor - 1]);
  banner(ROOMS[type].name.toUpperCase(), ROOMS[type].text(run.floor), () => {
    if (type === 'dig')
      raiseGarbage(
        Math.max(1, Math.min(4 + Math.round(run.floor * 0.7) + difficulty().run.garbage, topRow() - 6)),
      );
    if (type === 'dig') run.goal!.need = cellsWhere(c => c === 'junk').length;
    if (perk('broom')) burnBottomRows(perk('broom'));
    if (perk('toolbox')) gainResources(perk('toolbox') * 3);
    recallPiece();
    resumeRun();
  });
}

// фигура начинает с верха, чтобы пауза между комнатами не сбивала
export function recallPiece() {
  if (game.piece?.tnt) return;
  const { t, mark, el: element } = game.piece;
  game.piece = createPiece(t, mark, element);
  if (collides(game.piece.m, game.piece.x, game.piece.y)) hooks.toppedOut();
}

export function resumeRun() {
  if (game.state === 'over') return;
  game.state = 'play';
  game.fallTime = 0;
  closeChoice();
  emit('runChanged');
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

// клетки, разбитые взрывами, тоже идут в зачёт: каждые 10 как один ряд
export const goalRows = () => game.lines - run.linesAt + Math.floor(run.smashed / 10);

export function noteSmash(cells: number) {
  run.smashed += cells;
  if (run.goal && run.type === 'combo' && cells >= 4) run.goal.done = (run.goal.done ?? 0) + 1;
}
