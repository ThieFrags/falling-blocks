/** Состояние стенда боссов: выбранный босс, вкладка, скорость и ход времени. */
import { seededRandom, setRandomSource } from '../../src/domain/common/random';
import { type AnyBattle, drainEvents } from '../../src/domain/arena/battle';
import {
  type ArenaAction,
  act,
  createBattle,
  jumpToPhase,
  spawnNext,
  tickBattle,
} from '../../src/domain/arena/legend';
import { type LegendScenery } from '../../src/app/canvas/legends/legend-view';
import { tickMotions } from '../../src/app/canvas/legends/motion';
import {
  pauseLegendSound,
  reactLegendSound,
  tickLegendMusic,
} from '../../src/infrastructure/audio/legends/legend-player';
import { ROSTER } from './roster';

export const TABS = [
  ['look', 'Облик'],
  ['mechanics', 'Механики'],
  ['fight', 'Бой'],
] as const;
export type Tab = (typeof TABS)[number][0];

export const SPEEDS = [0.25, 0.5, 1];
const START_SEED = 42;
const REPEAT_PAUSE_MS = 500; // пауза между повторами анимации

export const lab = {
  boss: 0,
  tab: 'look' as Tab,
  speed: 1,
  isPaused: false,
  isRepeating: false, // «Облик»: анимация по кругу
  isWaiting: false, // «Механики»: фигура и босс ждут хода
  isImmortal: false,
  seed: START_SEED,
  sceneId: null as string | null, // готовая ситуация
  moveId: null as string | null, // последняя анимация на «Облике»
  repeatIn: 0,
  frameMs: 0, // сколько в среднем рисуется кадр
  battle: null as unknown as AnyBattle,
  scenery: null as unknown as LegendScenery,
};

export const current = () => ROSTER[lab.boss];
export const arena = () => ({ ...current(), battle: lab.battle, scenery: lab.scenery });

const FRAME_WEIGHT = 0.05; // насколько последний кадр меняет среднее
export const countPaint = (ms: number) => void (lab.frameMs += (ms - lab.frameMs) * FRAME_WEIGHT);

function freshBattle() {
  const { legend, view } = current();
  setRandomSource(seededRandom(lab.seed));
  lab.battle = createBattle(legend);
  lab.scenery = view.createScene();
  lab.moveId = null;
}

// «Облик»: поле расставлено, ходов нет
export function showLook(phase: number) {
  const { legend } = current();
  freshBattle();
  jumpToPhase(legend, lab.battle, phase);
  lab.battle.steps = [];
  legend.showcase(lab.battle);
  if (!lab.battle.flyer) spawnNext(legend, lab.battle);
  drainEvents(lab.battle);
}

export function playMove(id: string) {
  lab.moveId = id;
  lab.repeatIn = REPEAT_PAUSE_MS;
  lab.scenery.play(lab.battle, id);
}

export function openScene(id: string) {
  const { legend } = current(),
    scene = legend.scenes.find(s => s.id === id)!;
  freshBattle();
  lab.sceneId = id;
  if (scene.phase) jumpToPhase(legend, lab.battle, scene.phase);
  lab.battle.steps = [];
  drainEvents(lab.battle);
  scene.set(lab.battle);
  lab.battle.isImmortal = lab.isImmortal;
}

export function startFight(phase = 0) {
  freshBattle();
  lab.sceneId = null;
  lab.battle.isImmortal = lab.isImmortal;
  if (!phase) return;
  jumpToPhase(current().legend, lab.battle, phase);
  // переходы всех прошлых фаз подряд не ждём и не показываем
  lab.battle.steps = [];
  drainEvents(lab.battle);
}

export function restart() {
  if (lab.tab === 'look') showLook(lab.battle.phase);
  else if (lab.tab === 'mechanics' && lab.sceneId) openScene(lab.sceneId);
  else startFight();
}

export function openTab(tab: Tab) {
  Object.assign(lab, { tab, isPaused: false, sceneId: null });
  history.replaceState(null, '', `#${current().legend.key}/${tab}`);
  const first = current().legend.scenes[0];
  if (tab === 'look') showLook(0);
  else if (tab === 'mechanics' && first) openScene(first.id);
  else startFight();
}

export function openBoss(index: number) {
  lab.boss = index;
  openTab(lab.tab);
}

// адрес вида #singularity/fight открывает сразу нужное место
export function openFromAddress() {
  const [key, tab] = location.hash.slice(1).split('/');
  lab.boss = Math.max(
    0,
    ROSTER.findIndex(({ legend }) => legend.key === key),
  );
  openTab(TABS.find(([id]) => id === tab)?.[0] ?? 'look');
}

export function press(action: ArenaAction, isRepeat = false) {
  if (lab.tab === 'look' || lab.isPaused) return;
  act(current().legend, lab.battle, action, isRepeat);
}

// фигура ждёт, но начатый ход босса доигрывает
const isHeld = () =>
  lab.tab === 'look' || (lab.isWaiting && lab.battle.stage === 'flight' && !lab.battle.steps.length);

export function tickLab(realMs: number) {
  pauseLegendSound(lab.isPaused);
  if (lab.isPaused) return;
  const dt = realMs * lab.speed,
    { battle, scenery } = lab,
    { legend, sound } = current();
  if (!isHeld()) tickBattle(legend, battle, dt);
  for (const event of drainEvents(battle)) {
    scenery.react(battle, event);
    reactLegendSound(sound, battle, event, lab.speed);
  }
  tickLegendMusic(sound, battle, lab.speed);
  tickMotions(scenery.motions, dt);
  scenery.tick?.(battle, dt);
  if (!lab.isRepeating || !lab.moveId || scenery.motions.list.length) return;
  lab.repeatIn -= dt;
  if (lab.repeatIn <= 0) playMove(lab.moveId);
}
