/** забег: старт, время, конец комнаты */
import { shuffle } from '../../common/random';
import { SCORE_POINTS } from '../../config/shared/score-points';
import { FIRST_RISING_MS, RUN_FLOORS } from '../../config/modes/rogue-floors';
import { SURVIVE_ROOM } from '../../config/modes/rogue-rooms';
import { BOSS_ORDER } from '../../content/bosses';
import { ROOMS } from '../../content/cards';
import { emit } from '../../events/events';
import { clock } from '../../ports/ports';
import { climb, game, run, settings } from '../../state/state';
import { climbRules } from '../../rules/climb';
import { difficulty } from '../../rules/difficulty';
import { achieve } from '../match/achievements';
import { resetCat } from '../field/cat';
import { earnShards, packForClimb } from './climb';
import { resetFury, tickFury } from '../tools/fury';
import { raiseGarbage } from '../field/garbage';
import { giveReward, offerCards } from '../rewards/rewards';
import { offerStartSouvenirs } from '../rewards/souvenirs';
import { openDoors } from './doors';
import { banner, goalProgress, pickRoomType, setFloorLook, startRoom } from './rooms';
import { startRunBoss } from './run-boss';

// Рогалик: RUN_FLOORS этажей. На каждом: комната → карточка → дверь → комната → награда → босс.
// Поле переносится из комнаты в комнату, очищается только после босса.
export function resetRun(prepareRun?: () => void) {
  const active = game.mode === 'rogue' || game.mode === 'climb';
  Object.assign(run, {
    active,
    floor: 1,
    room: 0,
    phase: 'start',
    level: settings.runLevel, // у «Подъёма» вместо неё rules
    cards: {},
    souvenirs: [],
    relics: [],
    trophies: [],
    crafted: 0,
    made: 0,
    junkRaised: 0,
    hardJunkRaised: 0,
    curse: null,
    goal: null,
    umbrellaUsed: false,
    shelf: [],
    shopDry: 0,
    heartsBought: 0,
    sawUpgrader: false,
    climb: game.mode === 'climb',
    step: climb.step,
    rules: game.mode === 'climb' ? climbRules(climb.step) : null,
    shards: 0,
    freeRolls: 0,
    breathUsed: false,
    history: [],
    acornAt: undefined,
    startedAt: clock.now(),
    risingLeft: FIRST_RISING_MS,
  });
  resetFury();
  resetCat();
  if (!active) return;
  run.lives = difficulty().run.lives;
  // случайные боссы по возрастанию силы, последний всегда Король
  const others = shuffle(BOSS_ORDER.slice(0, -1)).slice(0, RUN_FLOORS - 1);
  run.bosses = [...BOSS_ORDER.filter(k => others.includes(k)), BOSS_ORDER[BOSS_ORDER.length - 1]];
  run.linesAt = 0;
  // Стартовый этаж и сборка влияют уже на фон и первую очередь фигур.
  prepareRun?.();
  setFloorLook();
}

// после создания партии игрок выбирает сувенир, затем первую причмочку
export function beginRun() {
  const enter = () => offerCards('С чего начнём?', () => startRoom(pickRoomType()));
  offerStartSouvenirs(run.climb ? () => packForClimb(enter) : enter);
}

export function tickRun(dt: number) {
  tickFury(dt);
  const { rising } = difficulty().run;
  if (
    rising &&
    run.phase === 'room' && // в бою мусор поднимает босс
    run.type !== 'survive' &&
    run.type !== 'dig' &&
    (run.risingLeft -= dt) <= 0
  ) {
    run.risingLeft = rising;
    raiseGarbage(1);
  }
  if (run.phase !== 'room' || !run.goal) return;
  if (run.type === 'survive') {
    run.goal.left = Math.max(0, (run.goal.left ?? 0) - dt);
    run.siege -= dt;
    if (run.siege <= 0) {
      run.siege =
        SURVIVE_ROOM.rowPauseMs -
        run.floor * SURVIVE_ROOM.fasterPerFloorMs -
        difficulty().run.garbage * SURVIVE_ROOM.fasterPerGarbageMs;
      raiseGarbage(1);
    }
  }
  if (goalProgress() >= 1) finishRoom();
}

export function finishRoom() {
  run.phase = 'done';
  game.score += SCORE_POINTS.roomPerFloor * run.floor;
  if (run.type === 'dig') achieve('digger');
  earnShards('room');
  emit('sound', 'win');
  banner('ПРОЙДЕНО!', ROOMS[run.type!].name, () => {
    if (run.room === 0) offerCards('Выбери причмочку', openDoors);
    else giveReward(run.reward, startRunBoss);
  });
}
