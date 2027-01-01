/** забег: старт, время, конец комнаты */
import { shuffle } from '../../common/random';
import { DIFFICULTIES, DIFFICULTY_KEYS } from '../../config/shared/difficulty-levels';
import { SCORE_POINTS } from '../../config/shared/score-points';
import { FIRST_RISING_MS, LEGEND_FLOORS } from '../../config/modes/rogue-floors';
import { SURVIVE_ROOM } from '../../config/modes/rogue-rooms';
import { BOSS_ORDER } from '../../content/bosses';
import { ROOMS } from '../../content/cards';
import { emit } from '../../events/events';
import { clock } from '../../ports/ports';
import { climb, game, run } from '../../state/state';
import { climbRules } from '../../rules/climb';
import { describeRun, describeSpeed, difficulty } from '../../rules/difficulty';
import { ROGUE_FLOORS, newBossFloors } from '../../rules/run-floors';
import { achieve } from '../match/achievements';
import { resetCat } from '../field/cat';
import { openChoice } from '../rewards/choice';
import { earnShards, packForClimb } from './climb';
import { resetFury, tickFury } from '../tools/fury';
import { raiseGarbage } from '../field/garbage';
import { giveReward, offerCards } from '../rewards/rewards';
import { offerStartSouvenirs } from '../rewards/souvenirs';
import { openDoors } from './doors';
import { banner, goalProgress, setFloorLook, startFirstRoom } from './rooms';
import { startRunBoss } from './run-boss';
import { claimOnce, keepOffer, saveRun } from './run-save';

// Забег: этажи с обычными боссами, за ними легенды (см. run-boss). На каждом обычном: комната → карточка → дверь → комната → награда → босс.
// Поле переносится из комнаты в комнату, очищается только после босса.
export function resetRun(prepareRun?: () => void) {
  const active = game.mode === 'rogue' || game.mode === 'climb';
  Object.assign(run, {
    active,
    floor: 1,
    room: 0,
    phase: 'start',
    level: 'normal',
    lives: DIFFICULTIES.normal.run.lives,
    cards: {},
    souvenirs: [],
    relics: [],
    fusions: [],
    trophies: [],
    legends: [],
    crafted: 0,
    made: 0,
    junkRaised: 0,
    hardJunkRaised: 0,
    curse: null,
    goal: null,
    umbrellaUsed: false,
    loopUsed: false,
    isRewound: false,
    hasHit: false,
    quietPieces: 0,
    calmLeft: 0,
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
    workshop: null,
    checkpoint: null,
    risingLeft: FIRST_RISING_MS,
  });
  resetFury();
  resetCat();
  if (!active) return;
  // боссы по возрастанию силы, последний всегда Король; в рогалике случайные, в «Подъёме» все
  const others = shuffle(BOSS_ORDER.slice(0, -1)).slice(0, newBossFloors(run.climb) - 1);
  run.bosses = [...BOSS_ORDER.filter(k => others.includes(k)), BOSS_ORDER[BOSS_ORDER.length - 1]];
  run.linesAt = 0;
  // Стартовый этаж и сборка влияют уже на фон и первую очередь фигур.
  prepareRun?.();
  setFloorLook();
}

// после создания партии игрок выбирает сувенир, затем первую причмочку
export function beginRun() {
  const enter = () =>
    offerCards('С чего начнём?', () => {
      saveRun();
      startFirstRoom();
    });
  if (run.climb) {
    run.lives = difficulty().run.lives;
    offerStartSouvenirs(() => packForClimb(enter));
    return;
  }
  openChoice({
    title: 'Насколько сложно?',
    text: `${ROGUE_FLOORS} этажей, на каждом босс, последние ${LEGEND_FLOORS} легендарные`,
    options: DIFFICULTY_KEYS.map(key => {
      const d = DIFFICULTIES[key];
      return {
        icon: d.icon,
        name: d.name,
        kind: 'сложность',
        text: describeRun(d),
        note: describeSpeed(d),
        rare: key === 'nightmare',
        pick() {
          run.level = key;
          run.lives = d.run.lives;
          offerStartSouvenirs(enter);
        },
      };
    }),
  });
}

export function tickRun(dt: number) {
  tickFury(dt);
  run.calmLeft = Math.max(0, run.calmLeft - dt);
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
  if (run.type === 'dig' && claimOnce('dig' + run.room)) achieve('digger');
  earnShards('room');
  emit('sound', 'win');
  banner('ПРОЙДЕНО!', ROOMS[run.type!].name, () => {
    if (run.room === 0)
      keepOffer('cards', () => offerCards('Выбери причмочку', () => keepOffer('doors', openDoors)));
    else giveReward(run.reward, startRunBoss);
  });
}
