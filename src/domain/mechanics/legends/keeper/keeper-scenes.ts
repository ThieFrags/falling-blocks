/** Хранитель времени на стенде: примерные поля, готовые ситуации и приёмы по кнопке */
import { KEEPER, KEEPER_SCENES, KEEPER_SHOWCASE, type SampleMove } from '../../../config/modes/legend-keeper';
import { COLORS, PIECE } from '../../../config/shared/piece-shapes';
import { emit } from '../../../arena/battle';
import { type ArenaField, createField, fillField } from '../../../arena/field';
import { flyerCells, landingOf, launch, rotate, shift } from '../../../arena/flight';
import type { LegendScene, LegendTrick } from '../../../arena/legend';
import {
  type MoveRecord,
  finishMove,
  isTapeFull,
  startTrack,
  watchMove,
  writeMove,
} from '../../../arena/mechanics/move-record';
import { stackQueue } from '../../../arena/piece-queue';
import { type KeeperBattle, callCopy, throwCopy } from './keeper-copy';

const LOOKS: Record<string, string> = {
  ...Object.fromEntries(Object.entries(PIECE).map(([name, t]) => [name, COLORS[t]])),
  '#': 'junk',
};

const STEP_MS = 160; // между движениями в примерном ходе

// Ход, как если бы его сделал игрок: повороты, потом сдвиги до столбца
export function sampleMove(field: ArenaField, { t, turns, column }: SampleMove): MoveRecord {
  const air = createField(field.width, field.height), // крутим над пустым полем: примеру ничто не мешает
    flyer = launch(air, t, COLORS[t], 0, 'down'),
    track = startTrack(flyer);
  const left = () => Math.min(...flyerCells(flyer).map(([x]) => x));
  flyer.y++;
  for (let i = 0; i < turns; i++) {
    rotate(air, flyer, 1);
    watchMove(track, flyer, STEP_MS);
  }
  while (left() !== column && shift(air, flyer, Math.sign(column - left()))) watchMove(track, flyer, STEP_MS);
  track.ms += STEP_MS;
  return finishMove(track, { ...flyer, y: landingOf(field, { ...flyer, y: 0 }).y }, KEEPER.replayPause);
}

interface SceneSetup {
  rows: string[];
  moves: SampleMove[];
  queue: number[];
  chosen?: number; // эхо уже выбрано
  turn?: number; // призрак уже повторяет
}

function arrange(battle: KeeperBattle, { rows, moves, queue, chosen, turn }: SceneSetup) {
  fillField(battle.field, rows, LOOKS);
  stackQueue(battle.queue, queue);
  for (const move of moves) writeMove(battle.cycle.tape, sampleMove(battle.field, move));
  battle.cycle.turn = turn ?? null;
  const sector = chosen ?? turn;
  if (sector !== undefined) battle.copy = { record: battle.cycle.tape.records[sector], sector, movesLeft: 1 };
}

export const showKeeper = (battle: KeeperBattle) => arrange(battle, KEEPER_SHOWCASE[battle.phase]);

export const KEEPER_CASES: LegendScene<KeeperBattle>[] = [
  {
    id: 'well',
    name: 'Колодец под эхо',
    text: 'Часы выбрали палку у правой стены. Нажми пробел: квадрат закроет яму, а эхо само соберёт четыре ряда. Потом «Заново» и закрой правый край: палка встанет на самой верхушке.',
    set: battle => arrange(battle, KEEPER_SCENES.well),
  },
  {
    id: 'outplay',
    name: 'Обыграй самого себя',
    text: 'Слева яма, и в неё летит призрак квадрата. Нажми пробел: свой квадрат оставь в середине, яму закроет призрак. Второй квадрат унеси до упора влево: уйдут ещё два ряда, и башня справа опустится до того, как на неё встанет палка.',
    phase: 1,
    set: battle => arrange(battle, KEEPER_SCENES.outplay),
  },
  {
    id: 'tower',
    name: 'Опасный столбец',
    text: 'Циферблат заполнен, часы бьют и выбирают квадрат: он поднял бы левую башню выше всех. До падения два хода. Поверни палку (X) и сбрось: четыре ряда уйдут, и эхо ляжет гораздо ниже.',
    set: battle => arrange(battle, KEEPER_SCENES.tower),
  },
  {
    id: 'forecast',
    name: 'Прогноз при быстром сбросе',
    text: 'Палка соберёт нижний ряд, и всё опустится. Пунктир уже стоит там, где призрак окажется после этого. Подвигай палку: он меняется вместе с ней. Верни на место и нажми пробел.',
    phase: 1,
    set: battle => arrange(battle, KEEPER_SCENES.forecast),
  },
  {
    id: 'cramped',
    name: 'Копии нет места',
    text: 'Левая башня почти у потолка, и квадрат туда не влезет: пунктир красный. Нажми пробел: копия рассыплется, поле останется как есть.',
    set: battle => arrange(battle, KEEPER_SCENES.cramped),
  },
  {
    id: 'swap',
    name: 'Запись после обмена',
    text: 'Нажми C, потом пробел. В деление попадёт квадрат, который лёг, а не фигура, ушедшая в Hold.',
    set: battle => arrange(battle, KEEPER_SCENES.swap),
  },
];

// дописать недостающие ходы примерными
function fillDial(battle: KeeperBattle) {
  const { tape } = battle.cycle,
    { moves } = KEEPER_SHOWCASE[battle.phase];
  while (!isTapeFull(tape)) {
    const record = sampleMove(battle.field, moves[tape.records.length]);
    emit(battle, { kind: 'recorded', record, sector: writeMove(tape, record) });
  }
}

export const KEEPER_TRICKS: LegendTrick<KeeperBattle>[] = [
  {
    id: 'record',
    name: 'Заполнить циферблат',
    text: 'Пустые деления получат примерные ходы. Следующий ход, и часы пробьют',
    run: fillDial,
  },
  {
    id: 'call',
    name: 'Бой часов',
    text: 'В первой фазе часы сразу выбирают эхо, во второй выходит призрак. Эхо упадёт через два твоих хода, призрак после первого',
    run(battle) {
      fillDial(battle);
      callCopy(battle);
    },
  },
  {
    id: 'throw',
    name: 'Уронить копию',
    text: 'Копия падает сейчас, не дожидаясь хода. Твоя фигура вернётся в начало очереди',
    run(battle) {
      fillDial(battle);
      callCopy(battle);
      const { flyer, queue } = battle;
      if (flyer) queue.next.unshift({ id: flyer.id, t: flyer.t, look: flyer.look, dir: flyer.dir });
      Object.assign(battle, { flyer: null, stage: 'resolve' });
      // бой часов или перемотка доигрывают, копия падает за ними
      const last = battle.steps.at(-1);
      if (!last) {
        throwCopy(battle);
        return;
      }
      const { run } = last;
      last.run = () => {
        run();
        throwCopy(battle);
      };
    },
  },
];
