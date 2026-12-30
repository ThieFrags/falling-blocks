/** Сингулярность: анимации вкладки «Облик». Пример живёт по настоящим правилам боя, поэтому и цепочки настоящие */
import type { Point } from '../../../../domain/types';
import { drainEvents, emit } from '../../../../domain/arena/battle';
import { DIRECTIONS, type Direction, opposite, vectorOf } from '../../../../domain/arena/direction';
import { blockAt, isFree, putBlock, takeBlocks } from '../../../../domain/arena/field';
import { advance, flyerCells, launch } from '../../../../domain/arena/flight';
import { act, lose, slam } from '../../../../domain/arena/legend';
import { faceCells, placeCore, shellCells } from '../../../../domain/arena/mechanics/core-body';
import { grownCore } from '../../../../domain/arena/mechanics/grow-core';
import { SINGULARITY } from '../../../../domain/config/modes/legend-singularity';
import { COLORS, PIECE } from '../../../../domain/config/shared/piece-shapes';
import { singularity } from '../../../../domain/mechanics/legends/singularity/singularity';
import type {
  SingularityBattle,
  Threat,
} from '../../../../domain/mechanics/legends/singularity/singularity-state';
import { grow } from '../../../../domain/mechanics/legends/singularity/singularity-threats';
import type { LegendMove } from '../legend-view';
import { startMotion } from '../motion';
import { type Scene, endDemo, reactTo } from './scene';

const ENDLESS_MS = 60_000; // пример кончится раньше: когда всё доиграет
const TAIL_MS = 350; // постоять перед возвратом к обычному полю
const STEP_MS = 330; // шаг фигуры
const WARN_MS = 1200; // сколько показывать предупреждение
const LAST = SINGULARITY.phases.length - 1;

interface Demo extends LegendMove {
  run: (scene: Scene, battle: SingularityBattle) => void;
}

const later = (scene: Scene, at: number, run: () => void) => void scene.script.push({ at, run });
const trick = (id: string) => (_: Scene, battle: SingularityBattle) =>
  singularity.tricks.find(t => t.id === id)!.run(battle);

function warn(battle: SingularityBattle, threat: Threat) {
  battle.threat = threat;
  emit(battle, { kind: 'threatened', threat: { ...threat } });
}

function flyIn(battle: SingularityBattle, t: number, dir: Direction) {
  battle.flyer = launch(battle.field, t, COLORS[t], battle.queue.made++, dir);
  battle.stage = 'flight';
}

// освободить дорогу к грани от самого края
function clearLane(battle: SingularityBattle, dir: Direction) {
  const [dx, dy] = vectorOf(opposite(dir));
  takeBlocks(
    battle.field,
    faceCells(battle.core, dir).flatMap(([x, y]) =>
      Array.from({ length: battle.field.width }, (_, i): Point => [x + dx * i, y + dy * i]),
    ),
  );
}

// последняя стадия уже выросла: вернуть прежний размер и обложить блоками
function shrink(battle: SingularityBattle) {
  battle.core = grownCore(battle.core, -SINGULARITY.grownBy);
  placeCore(battle.field, battle.core);
  shellCells(battle.core).forEach((cell, i) => {
    if (i % 5 !== 2) putBlock(battle.field, cell, COLORS[(i >> 2) % COLORS.length]);
  });
}

function startGrowth(battle: SingularityBattle) {
  battle.phase = LAST;
  emit(battle, { kind: 'phase', phase: LAST });
  grow(battle);
}

// самая полная из недостроенных граней, как выбирает и сам бой
function hungriest({ field, core }: SingularityBattle) {
  const filled = (dir: Direction) => faceCells(core, dir).filter(([x, y]) => blockAt(field, x, y)).length;
  return DIRECTIONS.filter(dir => filled(dir) < core.size).sort((a, b) => filled(b) - filled(a))[0] ?? 'down';
}

const DEMOS: Demo[] = [
  {
    id: 'flight',
    name: 'Полёт к кубу',
    run(scene, battle) {
      clearLane(battle, 'down');
      flyIn(battle, PIECE.T, 'down');
      for (let i = 1; i <= 4; i++) later(scene, i * STEP_MS, () => void advance(battle.field, battle.flyer!));
      later(scene, STEP_MS * 5, () => slam(singularity, battle));
    },
  },
  {
    id: 'shift',
    name: 'Переход в эту стадию',
    phases: [1, 2, 3, 4],
    run(_, battle) {
      Object.assign(battle, { eye: null, flyer: null });
      if (battle.phase < LAST) emit(battle, { kind: 'phase', phase: battle.phase });
      else {
        shrink(battle);
        startGrowth(battle);
      }
    },
  },
  { id: 'reverse', name: 'Разворот обхода', phases: [1], run: trick('reverse') },
  {
    id: 'inhale',
    name: 'Вдох: предупреждение и рывок',
    run(scene, battle) {
      clearLane(battle, 'down');
      battle.eye = null;
      warn(battle, { kind: 'inhale', left: 2 });
      flyIn(battle, PIECE.L, 'down');
      battle.flyer!.x -= 4;
      for (let i = 1; i <= 4; i++)
        later(scene, i * STEP_MS, () => {
          const flyer = battle.flyer!,
            from = { ...flyer };
          advance(battle.field, flyer);
          if (i % 2) return;
          flyer.x++;
          emit(battle, { kind: 'drifted', from, to: { ...flyer } });
        });
      later(scene, STEP_MS * 3, () => {
        battle.threat = { kind: 'inhale', left: 1 };
        emit(battle, { kind: 'threatTicked', threat: { ...battle.threat } });
      });
      later(scene, STEP_MS * 5.5, () => trick('inhale')(scene, battle));
    },
  },
  {
    id: 'gulp',
    name: 'Глоток: пасть и всасывание',
    run(scene, battle) {
      Object.assign(battle, { eye: null, flyer: null });
      warn(battle, { kind: 'gulp', left: 1, dir: hungriest(battle) });
      later(scene, WARN_MS, () => trick('gulp')(scene, battle));
    },
  },
  { id: 'choke', name: 'Подавился', run: trick('choke') },
  { id: 'miss', name: 'Промах: втянул обратно', run: trick('flyBy') },
  {
    id: 'fed',
    name: 'Сыт и снова голоден',
    run(scene, battle) {
      battle.fed = SINGULARITY.fedMoves;
      for (let i = 1; i <= SINGULARITY.fedMoves; i++) later(scene, i * STEP_MS * 2, () => battle.fed--);
    },
  },
  { id: 'face', name: 'Разрядка грани', run: trick('discharge') },
  {
    id: 'eyeHit',
    name: 'Попадание в глаз',
    run(scene, battle) {
      clearLane(battle, 'down');
      flyIn(battle, PIECE.O, 'down');
      const eye = { cell: faceCells(battle.core, 'down')[battle.core.size >> 1], dir: 'down' as const };
      battle.eye = { ...eye, left: 2 };
      emit(battle, { kind: 'eyeOpened', ...eye });
      later(scene, WARN_MS, () => slam(singularity, battle));
    },
  },
  {
    id: 'shell',
    name: 'Взрыв оболочки',
    run(scene, battle) {
      battle.eye = null;
      trick('shell')(scene, battle);
    },
  },
  {
    id: 'entryTurn',
    name: 'Поворот входа игроком',
    run(scene, battle) {
      clearLane(battle, 'down');
      clearLane(battle, 'left');
      flyIn(battle, PIECE.L, 'down');
      battle.charge = 1;
      later(scene, STEP_MS, () => act(singularity, battle, 'powerRight'));
      later(scene, STEP_MS * 5, () => {}); // дать разглядеть новый вход
    },
  },
  {
    id: 'rescue',
    name: 'Окно спасения',
    run(scene, battle) {
      const [piece] = battle.queue.next;
      clearLane(battle, 'down');
      clearLane(battle, 'left');
      piece.dir = 'down';
      for (const cell of flyerCells(launch(battle.field, piece.t, piece.look, piece.id, 'down')))
        if (isFree(battle.field, ...cell)) putBlock(battle.field, cell, COLORS[PIECE.J]);
      Object.assign(battle, { flyer: null, stage: 'flight', charge: 1 });
      battle.rescue = { left: SINGULARITY.ms.rescue / 2, dirs: ['left'] };
      emit(battle, { kind: 'rescueOpened', piece, dirs: ['left'] });
      later(scene, SINGULARITY.ms.rescue / 2.5, () => {
        act(singularity, battle, 'powerRight');
        battle.flyer = launch(battle.field, piece.t, piece.look, piece.id, piece.dir);
      });
    },
  },
  {
    id: 'spin',
    name: 'Поворот постройки',
    run(scene, battle) {
      warn(battle, { kind: 'spin', left: 1, quarter: 1 });
      later(scene, WARN_MS, () => trick('spinRight')(scene, battle));
    },
  },
  {
    id: 'grow',
    name: 'Рост: последний шанс и рывок',
    phases: [LAST - 1, LAST],
    run(scene, battle) {
      if (battle.phase === LAST) {
        shrink(battle);
        battle.phase = LAST - 1;
      }
      battle.flyer = null;
      warn(battle, { kind: 'grow', left: 1 });
      later(scene, WARN_MS, () => startGrowth(battle));
    },
  },
  {
    id: 'won',
    name: 'Гибель',
    run(_, battle) {
      Object.assign(battle, { flyer: null, eye: null, status: 'won' });
      emit(battle, { kind: 'won' });
    },
  },
  {
    id: 'lost',
    name: 'Поражение',
    run(_, battle) {
      battle.eye = null;
      lose(battle);
    },
  },
];
export const MOVES: LegendMove[] = DEMOS.map(({ id, name, phases }) =>
  phases ? { id, name, phases } : { id, name },
);

export function playDemo(scene: Scene, battle: SingularityBattle, id: string) {
  endDemo(scene);
  scene.demo = structuredClone({ ...battle, threat: null, events: [], steps: [] });
  startMotion(scene.motions, 'demo', ENDLESS_MS);
  DEMOS.find(demo => demo.id === id)!.run(scene, scene.demo);
}

// Отложенные шаги примера идут как в бою; доиграло всё: возвращаем обычное поле
export function tickDemo(scene: Scene, dt: number) {
  const { demo, motions, script } = scene;
  if (!demo) return;
  const [step] = demo.steps;
  if (step) {
    step.ms -= dt;
    if (step.ms <= 0) demo.steps.shift()!.run();
  }
  if (demo.rescue) demo.rescue.left -= dt;
  const events = drainEvents(demo);
  for (const event of events) reactTo(scene, demo, event);
  if (events.length || demo.steps.length || script.length || motions.list.length > 1) return;
  if (scene.isDemoOver) endDemo(scene);
  else {
    scene.isDemoOver = true;
    startMotion(motions, 'tail', TAIL_MS);
  }
}
