/** Переход прямо в выбранную комнату, с той же сборкой и тем же зерном при повторе. */
import type { DifficultyKey, RoomType } from '../../src/domain/types';
import { seededRandom, setRandomSource } from '../../src/domain/common/random';
import { keys } from '../../src/domain/common/utils';
import { FURY } from '../../src/domain/config/modes/rogue-fury';
import { DIFFICULTIES } from '../../src/domain/config/shared/difficulty-levels';
import { ROOMS } from '../../src/domain/content/cards';
import { CLIMB_STEPS } from '../../src/domain/content/climb';
import { emit } from '../../src/domain/events/events';
import { sound, stage } from '../../src/domain/ports/ports';
import { cat, climb, game, input, run, tools } from '../../src/domain/state/state';
import { difficulty } from '../../src/domain/rules/difficulty';
import { leaveBoss } from '../../src/domain/mechanics/bosses/boss';
import { raiseGarbage } from '../../src/domain/mechanics/field/garbage';
import { resetGame } from '../../src/domain/mechanics/match/match';
import { closeChoice } from '../../src/domain/mechanics/rewards/choice';
import { takeSouvenir } from '../../src/domain/mechanics/rewards/souvenirs';
import { PEACEFUL } from '../../src/domain/mechanics/run/doors';
import { startRoom } from '../../src/domain/mechanics/run/rooms';
import { startRunBoss } from '../../src/domain/mechanics/run/run-boss';
import { openTrivia } from '../../src/domain/mechanics/run/trivia';
import { $ } from '../../src/app/common/dom';
import { setPerk } from './loadout';

type Scene = RoomType | 'boss' | 'trivia';
export const SCENES: Record<Scene, { name: string }> = {
  ...ROOMS,
  trivia: { name: 'Викторина' },
  boss: { name: 'Босс этажа' },
};

interface Trial {
  scene: Scene;
  floor: number;
  level: DifficultyKey | number; // число — ступень «Подъёма»
  seed: number;
  supplies: boolean;
}

export const trial: Trial = { scene: 'dig', floor: 1, level: 'normal', seed: 42, supplies: false };
export const modeName = () =>
  typeof trial.level === 'number'
    ? `Подъём · ${trial.level}. ${CLIMB_STEPS[trial.level - 1].name}`
    : `Рогалик · ${DIFFICULTIES[trial.level].name}`;

export const RESOURCE_PACK = 10;
function giveSupplies() {
  for (const key of keys(tools.stock)) tools.stock[key] += RESOURCE_PACK;
}

const aids = {
  [`+${RESOURCE_PACK} каждого ресурса`]: giveSupplies,
  '+1 рыба': () => cat.fish++,
  'Полная ярость': () => (run.fury = FURY.full),
  '+1 ряд мусора': () => raiseGarbage(1),
};
export const aidNames = keys(aids);
export const usedAids = new Map<string, number>();

export function applyAid(name: keyof typeof aids) {
  aids[name]();
  usedAids.set(name, (usedAids.get(name) ?? 0) + 1);
}

function stopTrial() {
  game.state = 'idle';
  input.dirs = [];
  input.soft = false;
  stage.clear();
  leaveBoss();
  closeChoice();
}

export function showCatalog() {
  stopTrial();
  $('root').hidden = true;
}

export function startTrial() {
  const { cards, relics, souvenirs } = run;
  stopTrial();
  usedAids.clear();
  setRandomSource(seededRandom(trial.seed));
  if (typeof trial.level === 'number') {
    game.mode = 'climb';
    climb.step = trial.level;
  } else game.mode = 'rogue';
  game.state = 'play';
  resetGame(() => {
    if (typeof trial.level !== 'number') run.level = trial.level;
    run.lives = difficulty().run.lives;
    run.floor = trial.floor;
    run.type = null;
    run.relics = relics;
    souvenirs.forEach(takeSouvenir);
    for (const id of keys(cards)) setPerk(id, cards[id]!);
  });
  $('root').hidden = false;
  sound.unlock();
  emit('matchStarted');
  if (trial.supplies) giveSupplies();
  const { scene } = trial;
  if (scene === 'boss') startRunBoss();
  else if (scene === 'trivia') openTrivia();
  else {
    const visit = PEACEFUL[scene];
    if (visit) visit();
    else startRoom(scene, 'card');
  }
}
