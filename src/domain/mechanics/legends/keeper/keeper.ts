/** Хранитель времени: записывает ходы игрока и возвращает их на поле */
import { KEEPER } from '../../../config/modes/legend-keeper';
import { after, emit } from '../../../arena/battle';
import type { Legend } from '../../../arena/legend';
import { clearRows } from '../../../arena/mechanics/clear-rows';
import { createCycle, recordTurn, resetCycle } from '../../../arena/mechanics/ghost-cycle';
import { finishMove, startTrack, watchMove } from '../../../arena/mechanics/move-record';
import { type KeeperBattle, callCopy, throwCopy } from './keeper-copy';
import { KEEPER_CASES, KEEPER_TRICKS, showKeeper } from './keeper-scenes';

export const keeper: Legend<KeeperBattle> = {
  key: 'keeper',
  name: 'Хранитель времени',
  line: 'Угу. Этот ход я уже видел. Повторим?',
  hp: KEEPER.hp,
  size: KEEPER.field,
  phases: [
    {
      name: 'Эхо',
      from: 1,
      rule: 'Часы запоминают четыре твоих хода, а потом бьют и выбирают самую опасную фигуру. Через ход её копия упадёт в тот же столбец.',
      help: 'Красный знак на часах стоит у той, кого выберут. Пунктир показывает, куда ляжет копия. Подставь ей колодец: ряды, которые она соберёт, бьют Хранителя.',
    },
    {
      name: 'Призрак прошлого',
      from: KEEPER.ghostHealthShare,
      rule: 'Четыре хода запись, следующие четыре призрак повторяет их по порядку вместе с тобой. Сначала ложится твоя фигура, за ней копия.',
      help: 'Первые четыре хода ставь так, чтобы они пригодились дважды. Следующая копия всегда видна на часах.',
    },
  ],
  extra: () => ({ cycle: createCycle(KEEPER.dialMoves), track: null, copy: null }),
  spawned(battle) {
    battle.track = startTrack(battle.flyer!);
  },
  tick(battle, dt) {
    if (battle.track) watchMove(battle.track, battle.flyer!, dt);
  },
  act(battle) {
    if (battle.track && battle.flyer) watchMove(battle.track, battle.flyer, 0);
    return false;
  },
  resolve(battle, _, flyer) {
    // пишется то, что легло, а не то, что вышло: обмен через Hold часы не обманывает
    const record = finishMove(battle.track, flyer, KEEPER.replayPause),
      sector = battle.copy ? null : recordTurn(battle.cycle, record);
    battle.track = null;
    if (sector !== null) emit(battle, { kind: 'recorded', record, sector });
    clearRows(battle, { done: () => throwCopy(battle) });
  },
  beforeSpawn: callCopy,
  enterPhase(battle) {
    resetCycle(battle.cycle);
    battle.copy = null;
    after(battle, KEEPER.openMs);
  },
  showcase: showKeeper,
  tricks: KEEPER_TRICKS,
  scenes: KEEPER_CASES,
};
