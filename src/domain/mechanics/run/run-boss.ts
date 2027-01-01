/** босс этажа */
import { SHARDS } from '../../config/modes/climb-workshop';
import { RUN_FLOORS } from '../../config/modes/rogue-floors';
import { SOUVENIR_EVERY_BOSSES } from '../../config/modes/rogue-rewards';
import { BOSSES } from '../../content/bosses';
import { TROPHIES } from '../../content/cards';
import { boss, game, run } from '../../state/state';
import { hasTrophy } from '../../rules/perks';
import { spawnPiece } from '../../engine/lock';
import { achieve } from '../match/achievements';
import { enterBoss, leaveBoss } from '../bosses/boss';
import { closeChoice } from '../rewards/choice';
import { earnShards } from './climb';
import { offerRelics, offerSouvenirUpgrade } from '../rewards/rewards';
import { offerSouvenirs } from '../rewards/souvenirs';
import { banner, pickRoomType, recallPiece, resumeRun, setFloorLook, startRoom } from './rooms';
import { finishRun } from './run-end';

export function startRunBoss() {
  closeChoice();
  run.phase = 'boss';
  run.goal = null;
  run.umbrellaUsed = false;
  run.loopUsed = false;
  run.isRewound = false;
  run.hasHit = false;
  run.quietPieces = 0;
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
  if (run.floor === RUN_FLOORS) {
    finishRun(true);
    return;
  }
  spawnPiece();
  const offerRare = () =>
    offerRelics(
      'Добыча с босса',
      nextFloor,
      `Трофей «${TROPHIES[key].name}»: ${TROPHIES[key].text.toLowerCase()}`,
    );
  if (run.floor % SOUVENIR_EVERY_BOSSES === 0)
    offerSouvenirs('Сувенир с босса', taken =>
      taken ? offerSouvenirUpgrade(taken, offerRare) : offerRare(),
    );
  else offerRare();
}

export function nextFloor() {
  closeChoice();
  run.floor++;
  run.room = 0;
  setFloorLook();
  banner('ЭТАЖ ' + run.floor, 'Впереди: ' + BOSSES[run.bosses[run.floor - 1]].name, () =>
    startRoom(pickRoomType()),
  );
}
