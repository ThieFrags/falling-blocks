/** Магнитуда: приёмы по кнопке стенда */
import { MAGNITUDE, MAGNITUDE_LOOKS, MAGNITUDE_MS as MS } from '../../../config/modes/legend-magnitude';
import { hit } from '../../../arena/battle';
import { isFree, putBlock } from '../../../arena/field';
import type { LegendTrick } from '../../../arena/legend';
import { clearRowsWithStrips, turnToStrips } from '../../../arena/mechanics/gray-strip';
import { type MagnitudeBattle, markPin, turnPoles } from './turn-poles';

// Фигура возвращается в начало «Дальше»: пока поле переворачивается, лететь ей некуда
function recallFlyer(battle: MagnitudeBattle) {
  const { flyer, queue } = battle;
  if (flyer) queue.next.unshift({ id: flyer.id, t: flyer.t, look: flyer.look, dir: flyer.dir });
  battle.flyer = null;
  battle.stage = 'resolve';
}

// ряд у стены, к которой сейчас тянет, и его сосед
const wallRow = ({ field, schedule }: MagnitudeBattle) =>
  schedule.dir === 'down' ? { row: field.height - 1, next: field.height - 2 } : { row: 0, next: 1 };

function completeRow({ field }: MagnitudeBattle, line: number) {
  for (let x = 0; x < field.width; x++)
    if (isFree(field, x, line)) putBlock(field, [x, line], MAGNITUDE_LOOKS.junk);
}

function hangStrip(battle: MagnitudeBattle) {
  completeRow(battle, wallRow(battle).row);
  turnToStrips(battle.field, MAGNITUDE_LOOKS.strip);
}

export const magnitudeTricks: LegendTrick<MagnitudeBattle>[] = [
  {
    id: 'turn',
    name: 'Сменить полюса',
    text: 'Дырки забиваются, постройка улетает к другой стене',
    run(battle) {
      recallFlyer(battle);
      turnPoles(battle);
    },
  },
  {
    id: 'warn',
    name: 'Начать отсчёт',
    text: 'До смены две фигуры, в дырках дрожат опилки',
    run(battle) {
      battle.schedule.left = MAGNITUDE.warningPieces;
      recallFlyer(battle);
    },
  },
  {
    id: 'strip',
    name: 'Серая полоса',
    text: 'Крайний ряд дополняется мусором и сам уже не собирается',
    run(battle) {
      recallFlyer(battle);
      hangStrip(battle);
    },
  },
  {
    id: 'crack',
    name: 'Треснуть полосу',
    text: 'Собрать ряд рядом с полосой',
    run(battle) {
      recallFlyer(battle);
      hangStrip(battle);
      completeRow(battle, wallRow(battle).next);
      clearRowsWithStrips(battle, {
        look: MAGNITUDE_LOOKS.strip,
        crackMs: MS.crack,
        dir: battle.schedule.dir,
      });
    },
  },
  {
    id: 'pin',
    name: 'Залипание',
    text: 'Отметить блок и сразу сменить полюса',
    run(battle) {
      recallFlyer(battle);
      markPin(battle);
      turnPoles(battle);
    },
  },
  {
    id: 'phase',
    name: 'Вторая фаза',
    text: 'Урон до половины здоровья',
    run(battle) {
      hit(battle, battle.hp - battle.maxHp * MAGNITUDE.phases[1].from, 'test');
      recallFlyer(battle);
    },
  },
];
