/** Сингулярность: кнопки стенда, приём прямо сейчас */
import type { Point } from '../../../types';
import { SINGULARITY } from '../../../config/modes/legend-singularity';
import { COLORS } from '../../../config/shared/piece-shapes';
import { emit } from '../../../arena/battle';

import { isFree, putBlock, rectCells } from '../../../arena/field';
import { flyerCells, launch } from '../../../arena/flight';
import type { LegendTrick } from '../../../arena/legend';
import { faceCells, shellCells } from '../../../arena/mechanics/core-body';
import { circleEntry } from '../../../arena/mechanics/entry-order';
import { busyCells, giveMarks, settle } from './singularity-damage';
import { discharge } from './singularity-player';
import type { Quarter, SingularityBattle, ThreatKind } from './singularity-state';
import {
  LAST_PHASE,
  closeEye,
  dropThreat,
  makeThreat,
  openEye,
  strike,
  swallowFlyBy,
} from './singularity-threats';

const FLY_BY_SIZE = 2; // мимо пролетает квадрат

// В бою босс ходит, пока фигуры в полёте нет: вернуть её первой в очередь
function recallFlyer(battle: SingularityBattle) {
  const { flyer, queue } = battle;
  if (flyer) queue.next.unshift({ id: flyer.id, t: flyer.t, look: flyer.look, dir: flyer.dir });
  Object.assign(battle, { flyer: null, rescue: null, stage: 'resolve' });
}

function fill(battle: SingularityBattle, cells: Point[]) {
  const busy = new Set(busyCells(battle).map(cell => cell.join()));
  cells.forEach((cell, i) => {
    if (isFree(battle.field, ...cell) && !busy.has(cell.join()))
      putBlock(battle.field, cell, COLORS[(i >> 1) % COLORS.length]);
  });
}

function strikeNow(battle: SingularityBattle, kind: ThreatKind, quarter?: Quarter) {
  recallFlyer(battle);
  dropThreat(battle);
  const threat = makeThreat(battle, kind);
  strike(battle, quarter ? { ...threat, quarter } : threat);
}

const spinTrick = (id: string, name: string, quarter: Quarter): LegendTrick<SingularityBattle> => ({
  id,
  name,
  text: 'Куб поворачивается вместе со всей постройкой',
  run: battle => strikeNow(battle, 'spin', quarter),
});

export const TRICKS: LegendTrick<SingularityBattle>[] = [
  {
    id: 'eye',
    name: 'Открыть глаз',
    text: 'Глаз откроется у грани, куда скоро прилетит фигура',
    run(battle) {
      closeEye(battle);
      openEye(battle);
    },
  },
  {
    id: 'discharge',
    name: 'Разрядить грань',
    text: 'Достроить верхнюю грань и разрядить всё готовое',
    run(battle) {
      recallFlyer(battle);
      fill(battle, faceCells(battle.core, 'down'));
      discharge(battle);
    },
  },
  {
    id: 'shell',
    name: 'Замкнуть оболочку',
    text: 'Весь контур взрывается, остатки втягивает к кубу',
    run(battle) {
      recallFlyer(battle);
      const cells = shellCells(battle.core);
      fill(battle, cells);
      settle(battle, cells);
    },
  },
  {
    id: 'charge',
    name: 'Дать заряд',
    text: 'После этого Q и E меняют край входа',
    run: battle => giveMarks(battle, SINGULARITY.charge.marks),
  },
  {
    id: 'inhale',
    name: 'Вдох',
    text: 'Все блоки сдвигаются к кубу',
    run: battle => strikeNow(battle, 'inhale'),
  },
  {
    id: 'gulp',
    name: 'Глоток',
    text: 'Куб съедает слой с самой заполненной недостроенной грани',
    run: battle => strikeNow(battle, 'gulp'),
  },
  {
    id: 'choke',
    name: 'Подавиться',
    text: 'Глоток в полную грань: урон боссу',
    run(battle) {
      recallFlyer(battle);
      dropThreat(battle);
      const threat = makeThreat(battle, 'gulp');
      fill(battle, faceCells(battle.core, threat.dir!));
      strike(battle, threat);
    },
  },
  spinTrick('spinRight', 'Поворот по часовой', 1),
  spinTrick('spinLeft', 'Поворот против часовой', -1),
  {
    id: 'grow',
    name: 'Рост',
    text: 'Последняя стадия без отсчёта: куб больше на клетку с каждой стороны',
    run(battle) {
      if (battle.phase === LAST_PHASE) return;
      recallFlyer(battle);
      dropThreat(battle);
      Object.assign(battle, {
        phase: LAST_PHASE - 1,
        hp: Math.min(battle.hp, battle.maxHp * SINGULARITY.phases[LAST_PHASE]),
        threat: { kind: 'grow', left: 0 },
      });
    },
  },
  {
    id: 'flyBy',
    name: 'Промах',
    text: 'Фигуру, пролетевшую мимо, куб всасывает и лечится',
    run(battle) {
      recallFlyer(battle);
      const cells = rectCells(0, battle.field.height - FLY_BY_SIZE, FLY_BY_SIZE, FLY_BY_SIZE);
      fill(battle, cells);
      swallowFlyBy(battle, cells);
    },
  },
  {
    id: 'rescue',
    name: 'Занять вход',
    text: 'Заряд есть: поворот входа спасает от поражения',
    run(battle) {
      if (!battle.charge) giveMarks(battle, SINGULARITY.charge.marks);
      recallFlyer(battle);
      const [{ t, look, id, dir }] = battle.queue.next;
      fill(battle, flyerCells(launch(battle.field, t, look, id, dir)));
    },
  },
  {
    id: 'reverse',
    name: 'Развернуть обход',
    text: 'Стрелки в очереди пойдут по кругу в другую сторону',
    run(battle) {
      const { course } = battle,
        [first, ...rest] = battle.queue.next;
      Object.assign(course, { step: course.step === 1 ? -1 : 1, last: first.dir });
      for (const piece of rest) Object.assign(piece, { dir: circleEntry(course).dir, isDirHidden: false });
      emit(battle, { kind: 'courseReversed', step: course.step, pieceId: rest[0].id });
    },
  },
];
