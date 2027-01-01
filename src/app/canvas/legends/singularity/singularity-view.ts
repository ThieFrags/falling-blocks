/** Сингулярность: собирает кадр. Чёрный куб с глазом посреди поля, который к концу оказывается дырой */
import { reducedMotion } from '../../../common/dom';
import { SINGULARITY } from '../../../../domain/config/modes/legend-singularity';
import type {
  Quarter,
  SingularityBattle,
} from '../../../../domain/mechanics/legends/singularity/singularity-state';
import type { Flyer } from '../../../../domain/arena/flight';
import type { LegendView } from '../legend-view';
import { MOVES, playDemo, tickDemo } from './demos';
import { drawComet, drawEntries } from './entries';
import { drawBoss, drawBuild, drawGround, drawPiece } from './field-view';
import { CELL, MARGIN } from './looks';
import { drawAppetite, drawTally, drawTarget, drawThreat } from './marks';
import { shotOf } from './pose';
import { type Scene, createScene, reactTo, tickScene } from './scene';
import { drawNumbers, drawShows } from './shows';
import type { Brush } from '../../pixi/brush';

const WIDTH = SINGULARITY.field.width * CELL,
  HEIGHT = SINGULARITY.field.height * CELL;

// пока блоки или тело едут, метки на рёбрах показывали бы не туда
const QUIET = new Set([
  'spinCharge',
  'spin',
  'grow',
  'shift',
  'shellClosed',
  'miss',
  'pull',
  'inhaleCharge',
  'inhale',
  'face',
  'gulp',
  'choke',
]);

function drawScene(c: Brush, scene: Scene, battle: SingularityBattle) {
  const calm = reducedMotion(),
    shot = shotOf(scene, battle, calm),
    isMarked = battle.status === 'play' && !scene.motions.list.some(m => QUIET.has(m.id));
  c.fillStyle = '#06070d';
  c.fillRect(0, 0, WIDTH + 2 * MARGIN, HEIGHT + 2 * MARGIN);
  c.translate(MARGIN, MARGIN);
  c.save();
  c.beginPath();
  c.rect(0, 0, WIDTH, HEIGHT);
  c.clip();
  drawGround(c, scene, battle, shot, calm);
  if (shot.dusk > 0) {
    c.fillStyle = `rgba(0, 0, 0, ${shot.dusk})`;
    c.fillRect(0, 0, WIDTH, HEIGHT);
  }
  drawBoss(c, scene, battle, shot);
  drawBuild(c, scene, battle, shot, calm);
  if (isMarked) {
    drawTally(c, scene, battle);
    drawTarget(c, scene, battle);
    drawAppetite(c, scene, battle);
  }
  if (battle.status === 'play') drawThreat(c, scene, battle, calm);
  drawPiece(c, scene, battle, calm);
  drawShows(c, scene, battle, calm);
  c.restore();
  drawEntries(c, scene, battle);
  const turning = scene.motions.list.find(m => m.id === 'entryTurn');
  if (turning) {
    const { from, quarter } = turning.data as { from: Flyer; quarter: Quarter };
    drawComet(c, from.dir, quarter, turning.t / turning.ms);
  }
  drawNumbers(c, scene, battle);
}

export const singularityView: LegendView<SingularityBattle> = {
  size: { width: WIDTH + 2 * MARGIN, height: HEIGHT + 2 * MARGIN },
  board: { x: MARGIN, y: MARGIN, cell: CELL },
  accent: '#ffc27a',
  moves: MOVES,
  createScene() {
    const scene = createScene();
    return {
      motions: scene.motions,
      react: (battle, event) => reactTo(scene, battle, event),
      play: (battle, id) => playDemo(scene, battle, id),
      tick(battle, dt) {
        tickDemo(scene, dt);
        tickScene(scene, battle, dt);
      },
      draw: (c, battle) => drawScene(c, scene, scene.demo ?? battle),
    };
  },
};
