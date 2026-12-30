/** Пожиратель фигур: поза и движение тела в этом кадре из того, какая анимация идёт */
import type { Point } from '../../../../domain/types';
import { SHAPES } from '../../../../domain/config/shared/piece-shapes';
import {
  DIGEST_PHASE,
  type EaterBattle,
  foresee,
  isLastBite,
} from '../../../../domain/mechanics/legends/eater/eater-state';
import { matrixCells } from '../../../../domain/arena/legend';
import { reducedMotion } from '../../../common/dom';
import { shakeOffset } from '../effects/impact';
import { easeIn, easeInOut, easeOut, mix, motionsOf, portion, progressOf, pulse } from '../motion';
import type { EaterPose } from './eater-sprite';
import { CELL, type EaterStage, type Jump, SPLIT_BURST, UNRAVEL_BURST, WIN_BURST, sway } from './eater-stage';

// где и как стоит спрайт: опорная точка между ступнями, в точках холста
export interface EaterPlace {
  x: number;
  y: number;
  scaleX: number;
  scaleY: number;
  turn: number;
  alpha: number;
}
export interface EaterActing {
  pose: EaterPose;
  place: EaterPlace;
}

const BLINK_EVERY_MS = 3600;
const BLINK_MS = 130;
const LOST_SCALE = 1.75; // объелся всем полем

export function actEater(stage: EaterStage, battle: EaterBattle): EaterActing {
  const { motions } = stage,
    { body } = battle,
    { time } = motions,
    isSick = battle.phase >= DIGEST_PHASE,
    isLast = isLastBite(battle),
    verdict = foresee(battle),
    breath = Math.sin(time / 480) * 0.012;
  const meal = battle.meals[0] ?? (isSick ? null : stage.food);
  const pose: EaterPose = {
    time,
    sick: isSick ? 1 : 0,
    side: stage.side,
    open: stage.open,
    tongue: verdict === 'right' ? 0.75 + sway(time / 90) * 0.2 : isLast ? 0.55 : stage.open > 0.3 ? 0.15 : 0,
    lick: Math.sin(time / 420) * 0.35,
    gaze: stage.gaze,
    mood: verdict === 'right' ? 'greedy' : verdict ? 'disgust' : 'calm',
    isBlinking: time % BLINK_EVERY_MS < BLINK_MS,
    cheeks: 0,
    gulp: null,
    belly: isSick ? Math.max(0, Math.sin(time / 700)) * 0.4 : 0,
    paws: 0,
    food: meal && { cells: matrixCells(SHAPES[meal.t]).map(([x, y]): Point => [x, y]), color: meal.look },
    growths: body.growths,
    growing: 1,
    bud: battle.bud,
    isLast,
  };
  if (pose.food) {
    const top = Math.min(...pose.food.cells.map(cell => cell[1]));
    pose.food.cells = pose.food.cells.map(([x, y]) => [x, y - top]);
  }
  const place: EaterPlace = {
    x: (body.x + body.width / 2) * CELL,
    y: (body.y + body.height) * CELL,
    scaleX: 1 - breath,
    scaleY: 1 + breath,
    turn: 0,
    alpha: 1,
  };
  const acting = { pose, place };
  // срок вышел почти: нервничает
  if (battle.order?.left === 1 && !verdict && !isLast) {
    pose.mood = 'angry';
    pose.paws = sway(time / 130) >= 0 ? 1 : -1;
  }
  if (isLast) {
    // его трясёт не переставая
    place.x += sway(time / 41) * 0.8;
    squash(place, sway(time / 230) * 0.018);
    if (!verdict) pose.lick = Math.sin(time / 300) * 0.7;
  }
  for (const [id, act] of Object.entries(ACTS)) {
    const k = progressOf(motions, id);
    if (k !== null) act(acting, k, stage, battle);
  }
  if (battle.status === 'won' && progressOf(motions, 'win') === null && progressOf(motions, 'split') === null)
    place.alpha = 0;
  if (battle.status === 'lost' && progressOf(motions, 'lose') === null) {
    place.scaleX = place.scaleY = LOST_SCALE;
    sinkToFloor(place, battle, 1);
    Object.assign(pose, {
      mood: 'happy',
      gaze: [0, 0.7],
      open: 0,
      belly: 1,
      paws: 0,
      tongue: pulse((time / 1600) % 1),
    });
  }
  return acting;
}

// опоры он тоже съел: съезжает на дно и к середине, чтобы поместиться в стакан
function sinkToFloor(place: EaterPlace, { field }: EaterBattle, k: number) {
  place.x = mix(place.x, (field.width / 2) * CELL, k);
  place.y = mix(place.y, field.height * CELL, k);
}

const reachedPaw = (k: number) => (Math.floor(k * 6) % 2 ? 1 : -1);

// последняя стадия: хватает и заглатывает целиком, кусок ползёт по телу углами
function gobble({ pose, place }: EaterActing, k: number) {
  const pull = portion(k, 0, 0.26),
    snap = portion(k, 0.26, 0.36),
    gulp = portion(k, 0.36, 0.85);
  pose.food = null;
  pose.mood = 'greedy';
  pose.open = snap < 1 ? 1.1 * (1 - snap) : 0;
  pose.tongue = 1 - pull;
  squash(place, -pull * (1 - snap) * 0.14 + pulse(snap) * 0.2);
  if (gulp > 0 && gulp < 1) {
    pose.gulp = easeInOut(gulp);
    pose.mood = 'pain';
    squash(place, -pulse(gulp) * 0.12);
  }
  // и сразу разевает пасть снова
  if (gulp >= 1) pose.open = portion(k, 0.85, 1) * 0.8;
}

const squash = (place: EaterPlace, k: number) => {
  place.scaleX *= 1 + k;
  place.scaleY *= 1 - k;
};
const shake = (place: EaterPlace, k: number, power: number) => {
  const [dx, dy] = shakeOffset(k, power);
  place.x += dx;
  place.y += Math.min(0, dy);
};

const ACTS: Record<string, (acting: EaterActing, k: number, stage: EaterStage, battle: EaterBattle) => void> =
  {
    open({ pose, place }, k) {
      // присел и с рыком распахнул пошире
      pose.mood = 'greedy';
      pose.open *= 1 + pulse(portion(k, 0.2, 0.8)) * 0.35;
      pose.tongue = Math.max(pose.tongue, pulse(portion(k, 0.3, 1)));
      squash(place, pulse(portion(k, 0, 0.3)) * 0.14 - pulse(portion(k, 0.25, 0.7)) * 0.1);
    },
    lick({ pose, place }, k, { motions }) {
      // принюхался два раза, потом язык по кругу
      const sniff = pulse(portion(k, 0, 0.18)) + pulse(portion(k, 0.2, 0.38));
      pose.open = 0;
      squash(place, -sniff * 0.07);
      pose.gaze = [sway(motions.time / 200), -0.8];
      pose.mood = 'greedy';
      if (k < 0.4) return;
      pose.mood = 'happy';
      pose.tongue = pulse(portion(k, 0.4, 1));
      pose.lick = Math.sin(portion(k, 0.4, 1) * Math.PI * 4);
    },
    swallow(acting, k) {
      const { pose, place } = acting;
      if (pose.isLast) {
        gobble(acting, k);
        return;
      }
      pose.food = k > 0.92 ? pose.food : null;
      const pull = portion(k, 0, 0.25),
        snap = portion(k, 0.25, 0.32),
        chew = portion(k, 0.34, 0.68);
      pose.open = k < 0.25 ? 1 + pull * 0.12 : 1.12 * (1 - snap);
      pose.tongue = k < 0.25 ? 1 - pull * 0.8 : 0;
      pose.mood = k < 0.3 ? 'greedy' : 'happy';
      squash(place, -pull * (1 - snap) * 0.1 + pulse(snap) * 0.16);
      if (chew > 0 && chew < 1) {
        pose.cheeks = pulse(Math.min(1, chew * 1.1)) * 0.6 + 0.4;
        squash(place, sway(chew * Math.PI * 6) * 0.05);
      }
      const gulp = portion(k, 0.68, 0.95);
      if (gulp > 0 && gulp < 1) {
        pose.gulp = easeInOut(gulp);
        pose.isBlinking = true;
        pose.gaze = [0, -1];
        squash(place, -pulse(gulp) * 0.09);
      }
      pose.belly = Math.max(pose.belly, portion(k, 0.85, 1));
    },
    choke({ pose, place }, k, stage) {
      const source = motionsOf<string>(stage.motions, 'choke')[0]?.data;
      // ряды бьют слабее: только вздрогнул
      const force = source === 'rows' ? 0.45 : 1;
      pose.mood = 'pain';
      if (force === 1) {
        pose.open = 0;
        pose.cheeks = 1 - k;
        pose.tongue = pulse(k);
        pose.belly = pulse(k);
      }
      shake(place, k, 9 * force);
      squash(place, sway(k * 26) * (1 - k) * 0.12 * force);
    },
    grimace({ pose, place }, k, { motions }) {
      pose.mood = 'disgust';
      pose.open = 0;
      pose.tongue = pulse(k);
      pose.lick = 0.5;
      place.turn = sway(motions.time / 45) * 0.13 * pulse(k);
      squash(place, -pulse(k) * 0.07);
      // на «Облике» почки ещё нет: показываем слева
      pose.bud ??= [-1, 0];
    },
    grew({ pose, place }, k) {
      if (!pose.growths.length) pose.growths = [[-1, 0]];
      pose.growing = easeOut(k) * (1 + pulse(k) * 0.15);
      squash(place, -pulse(k) * 0.05);
    },
    shed({ pose, place }, k) {
      pose.growths = [];
      squash(place, pulse(portion(k, 0, 0.4)) * 0.08);
    },
    bite({ pose, place }, k) {
      pose.mood = 'angry';
      if (k < 0.4) {
        // колотит лапами
        pose.open = 0;
        pose.paws = sway(k * 80) >= 0 ? 1 : -1;
        place.y -= Math.abs(sway(k * 40)) * 5;
        shake(place, k, 3);
        return;
      }
      const chomp = portion(k, 0.4, 1);
      pose.open = Math.abs(Math.cos(chomp * Math.PI * 2.5));
      pose.cheeks = pose.open < 0.05 ? 1 : 0;
      squash(place, sway(chomp * Math.PI * 5) * 0.08);
    },
    spit({ pose, place }, k) {
      pose.side = 'up';
      pose.mood = 'angry';
      pose.gaze = [0, -1];
      // надул щёки, откинулся, плюнул
      const wind = portion(k, 0, 0.3),
        shot = portion(k, 0.3, 0.42);
      pose.open = shot * (1 - portion(k, 0.6, 0.8));
      pose.cheeks = shot ? 0 : wind;
      squash(place, wind * (1 - shot) * 0.16 - pulse(portion(k, 0.3, 0.6)) * 0.14);
    },
    jump({ pose, place }, k, stage) {
      const [{ data }] = motionsOf<Jump>(stage.motions, 'jump'),
        fly = portion(k, 0.22, 0.78),
        dx = data.from[0] - data.to[0],
        dy = data.from[1] - data.to[1],
        left = 1 - easeInOut(fly);
      place.x += dx * CELL * left;
      // выше обоих мест, чтобы не задевать кучу
      place.y += dy * CELL * left - pulse(fly) * (55 + Math.abs(dy) * 8);
      pose.open = 0;
      pose.gaze = [-Math.sign(dx), fly > 0.5 ? 0.8 : -0.6];
      pose.mood = 'happy';
      pose.paws = 0;
      squash(place, pulse(portion(k, 0, 0.3)) * 0.24);
      if (fly > 0 && fly < 1) {
        squash(place, -0.12);
        if (!reducedMotion()) place.turn = -Math.sign(dx) * Math.sin(fly * Math.PI * 2) * 0.16;
      }
      squash(place, pulse(portion(k, 0.76, 1)) * 0.28);
    },
    stay({ pose, place }, k) {
      // хотел прыгнуть, а некуда: развёл лапами
      pose.open = 0;
      pose.mood = 'angry';
      pose.gaze = [Math.sin(k * Math.PI * 4), 0];
      squash(place, pulse(k) * 0.12);
    },
    trap({ pose, place }, k, { motions }) {
      const grip = easeOut(portion(k, 0, 0.15)),
        free = portion(k, 0.82, 1);
      pose.mood = 'stunned';
      pose.open = 0;
      pose.tongue = 0.5;
      pose.cheeks = 0.8 * grip * (1 - free);
      // сплющен с боков и рвётся наружу
      const fight = sway(motions.time / 34) * 0.05;
      squash(place, -grip * (1 - free) * 0.15 + fight * (1 - free) + pulse(free) * 0.25);
      shake(place, 0.2, 5 * grip * (1 - free));
    },
    freed({ pose, place }, k) {
      // распрямился рывком и расправил лапы; если тут же прыгает, решает прыжок
      pose.mood = 'angry';
      pose.open = 0;
      squash(place, -pulse(portion(k, 0, 0.35)) * 0.16);
    },
    transform({ pose, place }, k, { motions }) {
      const swell = portion(k, 0.25, 0.8);
      pose.sick = easeInOut(swell);
      pose.mood = k < 0.8 ? 'pain' : 'disgust';
      pose.open = 0;
      pose.belly = pulse(portion(k, 0.1, 1)) * 2;
      pose.cheeks = pulse(portion(k, 0, 0.7));
      const wave = sway(motions.time / 60) * 0.06 * pulse(k);
      squash(place, wave);
      const big = 1 + pulse(swell) * 0.18;
      place.scaleX *= big;
      place.scaleY *= big;
    },
    rumble({ pose, place }, k) {
      // волна проходит по животу три раза
      pose.mood = 'disgust';
      pose.open = 0;
      pose.belly = Math.max(0, Math.sin(k * Math.PI * 6)) * 1.8;
      pose.gaze = [0, 1];
      squash(place, sway(k * Math.PI * 6) * 0.045);
    },
    burp({ pose, place }, k) {
      pose.side = 'up';
      const rise = portion(k, 0, 0.32),
        out = portion(k, 0.32, 0.42);
      if (rise < 1) {
        pose.gulp = 1 - easeInOut(rise);
        pose.food = null;
        pose.mood = 'pain';
        pose.open = 0;
        pose.cheeks = rise;
      } else {
        pose.food = null;
        pose.mood = k > 0.75 ? 'happy' : 'pain';
        pose.open = out * (1 - portion(k, 0.7, 0.85));
        pose.tongue = 0.6;
      }
      squash(place, pulse(rise) * 0.15 - pulse(portion(k, 0.32, 0.6)) * 0.16);
    },
    beg({ pose, place }, k) {
      // тянется к фигуре всем телом, трижды, и каждый раз выше
      const reach = Math.abs(Math.sin(k * Math.PI * 3)) * (0.5 + k * 0.5);
      pose.open = 0.75 + reach * 0.25;
      pose.tongue = 0.5 + reach * 0.5;
      pose.mood = 'greedy';
      pose.gaze = [Math.sin(k * Math.PI * 4) * 0.8, -0.8];
      pose.paws = reachedPaw(k);
      squash(place, -reach * 0.11 + (1 - reach) * 0.06);
    },
    healed({ pose, place }, k) {
      // чужое тоже впрок: довольно оседает
      pose.mood = 'happy';
      pose.open = 0;
      pose.belly = pulse(k) * 1.4;
      squash(place, pulse(k) * 0.08);
    },
    gnaw({ pose, place }, k) {
      // грызёт без передышки: щёлкает зубами вверх
      const bites = k * Math.PI * 7;
      pose.side = 'up';
      pose.mood = 'angry';
      pose.gaze = [0, -1];
      pose.tongue = 0;
      pose.open = k > 0.9 ? 0.7 : 0.25 + Math.abs(Math.cos(bites)) * 0.75;
      squash(place, -Math.abs(Math.sin(bites)) * 0.1);
    },
    unravel({ pose, place }, k, { motions }) {
      // старая кожа трещит всё сильнее, потом из неё лезет новый облик
      const crack = portion(k, 0, UNRAVEL_BURST),
        grow = portion(k, UNRAVEL_BURST, 0.75),
        roar = portion(k, 0.7, 1);
      if (crack < 1) {
        Object.assign(pose, { isLast: false, mood: 'pain', open: 0, cheeks: crack, belly: 1 + crack * 3 });
        const big = 1 + crack * 0.16 + Math.max(0, sway(crack * Math.PI * 7)) * 0.05;
        place.scaleX *= big;
        place.scaleY *= big;
        place.x += sway(motions.time / 24) * 2.5 * crack;
        return;
      }
      pose.mood = 'greedy';
      pose.belly = 1 - grow;
      pose.side = 'up';
      pose.open = easeOut(roar);
      pose.tongue = roar;
      const pop = 1 + (1 - easeOut(grow)) * 0.3;
      place.scaleX *= pop;
      place.scaleY *= pop;
      squash(place, -pulse(roar) * 0.12);
    },
    split({ pose, place }, k, { motions }) {
      // три рывка: каждый шов расходится со своим толчком
      const blow = portion(k, 0, SPLIT_BURST),
        step = Math.floor(blow * 3.4);
      pose.mood = 'pain';
      pose.open = 0;
      pose.tongue = 0;
      pose.cheeks = 1;
      pose.belly = step * 1.1 + blow;
      const big = 1 + step * 0.1 + easeIn(blow) * 0.25;
      place.scaleX *= big;
      place.scaleY *= big;
      place.x += sway(motions.time / 20) * 3.5 * blow;
      if (blow >= 1) place.alpha = 0;
    },
    win({ pose, place }, k, { motions }) {
      // раздувается рывками и лопается
      const blow = portion(k, 0, WIN_BURST);
      pose.mood = 'pain';
      pose.open = 0;
      pose.cheeks = 1;
      pose.belly = blow * 3;
      const big = 1 + easeIn(blow) * 0.5 + Math.max(0, sway(blow * Math.PI * 6)) * 0.08;
      place.scaleX *= big;
      place.scaleY *= big;
      place.x += sway(motions.time / 22) * 3 * blow;
      if (blow >= 1) place.alpha = 0;
    },
    lose({ pose, place }, k, _stage, battle) {
      const eat = portion(k, 0.08, 0.8);
      sinkToFloor(place, battle, easeInOut(portion(k, 0.45, 0.8)));
      pose.side = 'up';
      pose.open = k < 0.8 ? 0.8 + sway(eat * 40) * 0.2 : 1 - portion(k, 0.8, 0.86);
      pose.tongue = k < 0.8 ? 0.4 : 0;
      pose.mood = 'happy';
      pose.belly = eat;
      const big = mix(1, LOST_SCALE, eat);
      place.scaleX *= big;
      place.scaleY *= big;
      squash(place, sway(eat * 40) * 0.04 * (1 - portion(k, 0.8, 1)));
    },
  };
