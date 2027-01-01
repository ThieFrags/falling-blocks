/** босс этажа: обычный или легенда */
import { SHARDS } from '../../config/modes/climb-workshop';
import { shuffle } from '../../common/random';
import { keys, resources } from '../../common/utils';
import { LEGEND_INTRO_MS } from '../../config/modes/legend-match';
import { SOUVENIR_EVERY_BOSSES } from '../../config/modes/rogue-rewards';
import { TROPHIES, ROOMS } from '../../content/cards';
import { boss, game, run } from '../../state/state';
import { hasTrophy } from '../../rules/perks';
import {
  bossFloors,
  floorBossName,
  floorLegend,
  isLegendFloor,
  legendFloors,
  runFloors,
} from '../../rules/run-floors';
import { spawnPiece } from '../../engine/lock';
import { achieve } from '../match/achievements';
import { enterBoss, leaveBoss } from '../bosses/boss';
import { callRunLegend } from '../legends/legend-control';
import { closeChoice, openChoice } from '../rewards/choice';
import { earnShards } from './climb';
import { offerAnyUpgrade, offerCards, offerRelics, offerSouvenirUpgrade } from '../rewards/rewards';
import { openShop } from '../rewards/shop';
import { offerSouvenirs } from '../rewards/souvenirs';
import { openUpgrader } from '../rewards/upgrader';
import { stockTotal } from '../tools/stock';
import { banner, recallPiece, resumeRun, setFloorLook, startFirstRoom } from './rooms';
import { finishRun } from './run-end';
import { keepOffer, saveRun } from './run-save';

export function startRunBoss() {
  closeChoice();
  run.phase = 'boss';
  run.goal = null;
  run.umbrellaUsed = false;
  run.loopUsed = false;
  run.isRewound = false;
  run.hasHit = false;
  run.quietPieces = 0;
  const legend = floorLegend();
  if (legend) {
    game.state = 'idle'; // бой идёт на своей арене, обычное поле ждёт
    callRunLegend(legend);
    return;
  }
  boss.mode = 'run';
  recallPiece();
  if (game.state === 'over') return;
  resumeRun();
  enterBoss(run.bosses[run.floor - 1], finishRunBoss);
  boss.springReady = hasTrophy('clown');
}

export function finishRunBoss() {
  const key = boss.key!;
  leaveBoss();
  if (run.lives === 1) achieve('brink');
  earnShards('boss', run.floor * SHARDS.bossPerFloor);
  game.grid = game.grid.map(r => r.map(() => null));
  run.trophies.push(key);
  run.curse = null;
  run.phase = 'done';
  if (run.floor === runFloors()) {
    finishRun(true);
    return;
  }
  spawnPiece();
  const offerRare = () =>
    keepOffer('loot', () =>
      offerRelics(
        'Добыча с босса',
        nextFloor,
        run.floor === bossFloors()
          ? 'Король повержен, но забег не кончился: дальше легенды'
          : `Трофей «${TROPHIES[key].name}»: ${TROPHIES[key].text.toLowerCase()}`,
        true,
      ),
    );
  if (run.floor % SOUVENIR_EVERY_BOSSES === 0)
    keepOffer('souvenir', () =>
      offerSouvenirs('Сувенир с босса', taken =>
        taken ? offerSouvenirUpgrade(taken, offerRare) : offerRare(),
      ),
    );
  else offerRare();
}

// бой с легендой кончился: победа или сердец больше нет
export function finishRunLegend(isWon: boolean) {
  run.phase = 'done';
  if (isWon && run.lives === 1) achieve('brink');
  if (isWon) earnShards('legend');
  if (!isWon || run.floor === runFloors()) finishRun(isWon);
  else
    keepOffer('loot', () =>
      offerRelics(
        'Добыча с босса',
        () => keepOffer('training', () => offerAnyUpgrade(nextFloor)),
        undefined,
        true,
      ),
    );
}

const FINAL_LEGEND = 'singularity';

// Кого встретим после Короля. Бросаем кости только здесь: до этих этажей забег идёт как раньше
function drawLegends() {
  const others = keys(LEGEND_INTRO_MS).filter(key => key !== FINAL_LEGEND);
  run.legends = [...shuffle(others).slice(0, legendFloors() - 1), FINAL_LEGEND];
}

// Перед легендой боя в комнатах нет: причмочка, потом лавка или машина
function openLegendStop() {
  const doors = [
    {
      ...ROOMS.shop,
      pick: () => keepOffer('shop', () => openShop(startRunBoss)),
      note: `Сейчас у тебя ${resources(stockTotal())}`,
    },
    { ...ROOMS.upgrader, pick: () => keepOffer('upgrader', () => openUpgrader(startRunBoss)), note: '' },
  ];
  const openStop = () =>
    openChoice({
      title: 'Куда пойдём?',
      text: `Потом сразу ${floorBossName()}. Сувениры и причмочки пойдут в бой с тобой`,
      options: doors.map(({ icon, name, kind = '', text, note, pick }) => ({
        icon,
        name,
        kind,
        text: text(run.floor),
        note,
        rare: true,
        pick,
      })),
    });
  keepOffer('cards', () => offerCards('Выбери причмочку', openStop));
}

export function nextFloor() {
  closeChoice();
  run.floor++;
  run.room = 0;
  if (run.floor > bossFloors() && !run.legends.length) drawLegends();
  setFloorLook();
  saveRun();
  enterFloor();
}

// сюда же ведёт «Продолжить»
export const enterFloor = () =>
  banner(
    'ЭТАЖ ' + run.floor,
    'Впереди: ' + floorBossName(),
    isLegendFloor() ? openLegendStop : startFirstRoom,
  );
