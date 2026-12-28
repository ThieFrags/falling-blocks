/** битва: ход боя, броски, урон, поход */
import type { BossItem, BossKey, ThrowKind } from '../types';
import { keys } from '../core/utils';
import { boss, game, quiz, settings, run, audio } from '../core/state';
import { BOSSES, BOSS_ORDER, HARD_BOSS, THROWABLES, BOSS_DAMAGE, BOSS_HEAL } from '../data/bosses';
import { difficulty, setSpeedBase } from './difficulty';
import { WINDUP_MS, TOSS_MS, RETURN_MS, FALL_SPEED, PARRY_ROW } from '../config/rules';
import { dice, random, randomInt, shuffle } from '../core/random';
import { PACKS } from '../data/packs';
import { RUN_BOSS_HP, RUN_SPEED } from '../data/cards';
import { resetAchievements, achieve } from './achievements';
import { applyTheme } from '../ui/theme';
import { renderBossPanel, bossPose, showBossNumber } from '../ui/boss-panel';
import { bossIntroShow, bossDeathShow } from '../fx/show-boss';
import { bossVoice, deflectSound } from '../audio/boss-tracks';
import { movePiece } from '../engine/pieces';
import { drawGame } from '../render/board';
import { hasRelic, perk, umbrellaBlocks } from './perks';
import { landItem } from './boss-effects';
import { showBonus } from '../ui/messages';
import { cellsWhere, spawnPiece } from '../engine/board';
import { cellsFx } from '../fx/particles';
import { thud } from '../audio/effects';
import { gainFury } from './fury';
import { finishRunBoss } from './run';
import { DIFFICULTY_KEYS } from '../config/difficulty';
import { save, loadNumber } from '../core/storage';
import { saveRecord } from '../engine/game';
import { showVictory } from '../ui/screens';

// Битва с боссом: ход боя, броски, урон. Что делает каждый предмет, см. boss-effects.

export const isBossFight = () => boss.key !== null;
export const isHardBoss = () => boss.mode in BOSSES; // выбран отдельно, а не в БОСС РАШ или забеге
export const bossLevel = () => difficulty().boss;
export const isEnraged = () => isBossFight() && (boss.hp <= boss.maxHp / 2 || !!difficulty().rage);
export const hasCurse = (kind: ThrowKind) => (boss.curses[kind] ?? 0) > 0;

// босс ходит над полем между тремя точками и замирает на замахе
export function moveBoss(dt: number) {
  if (boss.timer > WINDUP_MS || boss.x !== boss.lane) {
    const step = (dt / 900) * (isEnraged() ? 1.4 : 1);
    boss.x = Math.abs(boss.lane - boss.x) <= step ? boss.lane : boss.x + Math.sign(boss.lane - boss.x) * step;
  }
  boss.laneLeft -= dt;
  if (boss.laneLeft > 0) return;
  boss.laneLeft = random(2600, 4600) * bossLevel().pace;
  const lanes = [-1, 0, 1].filter(l => l !== boss.lane);
  boss.lane = lanes[randomInt(0, 1)];
}

// боя больше нет. Сбрасываем и dying: пока он стоит, проигрыш не засчитывается
export function leaveBoss() {
  Object.assign(boss, { key: null, dying: false, items: [], curses: {}, slippery: 0, bombLeft: 0 });
}

// вызывается при каждой новой партии; вне битвы просто всё выключает
export function resetBoss() {
  leaveBoss();
  if (!PACKS[game.pack].boss) return;
  quiz.enabled = settings.bossQuiz !== 'none';
  quiz.deck = [];
  enterBoss(isHardBoss() ? (boss.mode as BossKey) : BOSS_ORDER[boss.round]);
}

export function enterBoss(key: BossKey) {
  const b = BOSSES[key],
    order = BOSS_ORDER.indexOf(key),
    hp = Math.round(
      (run.active ? RUN_BOSS_HP[run.floor - 1] : b.hp * (isHardBoss() ? HARD_BOSS.hp : 1)) * bossLevel().hp,
    );
  Object.assign(boss, {
    key,
    hp,
    maxHp: hp,
    timer: 5000,
    items: [],
    curses: {},
    slippery: 0,
    bombLeft: 0,
    lastItem: null,
    dying: false,
    finished: false,
    x: 0,
    lane: 0,
    laneLeft: 3000,
    springReady: false,
    extra: difficulty().steal ? stolenItem(key) : null,
    thrown: 0,
    inked: false,
  });
  resetAchievements('fight');
  setSpeedBase(run.active ? RUN_SPEED[run.floor - 1] : isHardBoss() ? 3 + (order >> 1) : 1 + order);
  applyTheme(b.theme);
  audio.track = b.track;
  audio.step = 0;
  renderBossPanel();
  bossIntroShow(b);
  bossVoice('laugh');
}

export function tickBoss(dt: number) {
  for (const kind of keys(boss.curses)) if ((boss.curses[kind]! -= dt) <= 0) delete boss.curses[kind];
  moveBoss(dt);
  // бонго: фигура приплясывает
  if (hasCurse('bongo') && (boss.shake -= dt) <= 0) {
    boss.shake = 650;
    movePiece(dice() < 0.5 ? -1 : 1);
    drawGame();
  }
  const before = boss.timer;
  boss.timer -= dt;
  if (before > WINDUP_MS && boss.timer <= WINDUP_MS) {
    bossPose('windup');
    bossVoice('windup');
  }
  if (boss.timer <= 0) {
    const pace = bossLevel().pace * (isHardBoss() ? HARD_BOSS.pace : 1) * (isEnraged() ? 0.75 : 1);
    boss.timer = BOSSES[boss.key!].every * pace * random(0.85, 1.15);
    throwItem();
    if (boss.hp <= boss.maxHp * bossLevel().twin) throwItem(); // под конец по два предмета
  }
  for (const item of [...boss.items]) moveItem(item, dt);
}

// предмет другого босса; подарок и бомба работают только у своих
export const stolenItem = (key: BossKey) =>
  shuffle(
    keys(BOSSES)
      .filter(k => k !== key)
      .flatMap(k => BOSSES[k].items)
      .filter(k => k !== 'gift' && k !== 'bomb'),
  )[0];
export const bossItems = () => [...BOSSES[boss.key!].items, ...(boss.extra ? [boss.extra] : [])];

export function throwItem() {
  const kinds = bossItems().filter(
      k => k !== boss.lastItem && !hasCurse(k) && !(k === 'bomb' && boss.bombLeft),
    ),
    kind = kinds[randomInt(0, kinds.length - 1)] ?? BOSSES[boss.key!].items[0],
    wide = THROWABLES[kind].wide ?? 1;
  // по всей ширине поля, но не туда же, куда в прошлый раз, и не вплотную к летящему
  const columns = [...Array(11 - wide).keys()],
    fresh = columns.filter(
      x => Math.abs(x - boss.lastCol) > 2 && !boss.items.some(o => Math.abs(o.col - x) < 3),
    ),
    pool = fresh.length ? fresh : columns;
  const col = pool[randomInt(0, pool.length - 1)];
  boss.lastItem = kind;
  boss.lastCol = col;
  boss.items.push({
    kind,
    wide,
    col,
    y: -2,
    phase: 'toss',
    t: 0,
    turn: dice(),
    from: boss.x,
    caught: hasRelic('tentacle') && ++boss.thrown % 3 === 0,
  });
  bossPose('throw');
  bossVoice('throw');
}

// столбец, над которым висит середина предмета
export const itemCenter = (item: BossItem) => item.col + (item.wide - 1) / 2;
export const topOf = (col: number) => {
  const y = game.grid.findIndex(r => r[col]);
  return y < 0 ? 20 : y;
};

// куда сейчас надо отбивать: к той точке, где босс
export const bossSide = () => Math.round(boss.x);

export function moveItem(item: BossItem, dt: number) {
  item.t += dt;
  item.turn += dt / 1100;
  if (item.phase === 'toss') {
    if (item.t >= TOSS_MS) item.phase = 'fall';
    return;
  }
  if (item.phase === 'back') {
    item.turn += dt / 400;
    if (item.t < RETURN_MS) return;
    boss.items = boss.items.filter(o => o !== item);
    if (item.hits) damageBoss(BOSS_DAMAGE.deflect * (1 + 0.5 * perk('echo')));
    return;
  }
  item.y += FALL_SPEED * dt * bossLevel().speed * (isHardBoss() ? HARD_BOSS.speed : 1);
  if (item.y >= PARRY_ROW && (item.caught || boss.springReady)) {
    if (!item.caught) boss.springReady = false;
    bounceItem(item, bossSide(), true);
    return;
  }
  if (item.y >= PARRY_ROW && touchesPiece(item)) {
    // предмет летит в ту сторону, с какой стороны от середины фигуры он был
    const offset = itemCenter(item) - pieceCenter(),
      side = bossSide(),
      to = offset < -0.6 ? -1 : offset > 0.6 ? 1 : 0,
      hits = side === 0 || to === side; // босс по центру: годится любая сторона
    bounceItem(item, to, hits);
    if (hits) achieve('parry');
    return;
  }
  const floor = Math.min(...Array.from({ length: item.wide }, (_, i) => topOf(item.col + i)));
  if (item.y < floor - 1) return;
  boss.items = boss.items.filter(o => o !== item);
  if (!umbrellaBlocks()) landItem(item.kind, item.col);
}

// hits: попадёт ли в босса; промах тоже спасает поле, но урона не даёт
export function bounceItem(item: BossItem, side: number, hits: boolean) {
  Object.assign(item, { phase: 'back', t: 0, side, hits });
  deflectSound();
  if (hits) {
    game.score += 50 * game.level;
    showBonus('Точно в босса!');
  } else showBonus('Мимо! Босс ' + ['слева', 'по центру', 'справа'][bossSide() + 1]);
}

export function pieceCenter() {
  const xs = game.piece.m.flatMap(r => r.map((v, i) => (v ? i : -1)).filter(i => i >= 0));
  return game.piece.x + xs.reduce((a, b) => a + b, 0) / xs.length;
}

export const touchesPiece = (item: BossItem) =>
  game.piece.m.some((r, j) =>
    r.some(
      (v, i) =>
        v && Math.abs(game.piece.x + i - itemCenter(item)) <= 1 && Math.abs(game.piece.y + j - item.y) <= 0.9,
    ),
  );

export function damageBoss(points: number) {
  if (!isBossFight() || boss.dying || points <= 0) return;
  const wasEnraged = isEnraged();
  boss.hp = Math.max(0, boss.hp - Math.round(points));
  bossPose('hurt');
  bossVoice('hurt');
  showBossNumber('−' + Math.round(points), '#ffd23f');
  renderBossPanel();
  if (boss.hp === 0) defeatBoss();
  else if (!wasEnraged && isEnraged()) {
    showBonus(BOSSES[boss.key!].name + ' в ярости!');
    bossVoice('laugh');
  }
}

export function healBoss(points: number) {
  if (!isBossFight() || boss.dying) return;
  boss.hp = Math.min(boss.maxHp, boss.hp + points);
  showBossNumber('+' + points, '#7dff8a');
  renderBossPanel();
}

// новая фигура: считаем шаги бомбы и скользких фигур
export function onBossPiece() {
  if (!isBossFight()) return;
  if (boss.slippery) boss.slippery--;
  if (!boss.bombLeft) return;
  const cells = cellsWhere(c => c === 'bomb');
  if (!cells.length)
    boss.bombLeft = 0; // обезвредили динамитом или киркой
  else if (--boss.bombLeft === 0) {
    cellsFx(cells);
    cells.forEach(([x, y]) => (game.grid[y][x] = null));
    thud();
    showBonus('Бомба вылечила босса!');
    healBoss(BOSS_HEAL.bomb);
  }
}

export function defeatBoss() {
  if (boss.key === 'octopus' && !boss.inked) achieve('dry');
  Object.assign(boss, { dying: true, items: [], curses: {}, slippery: 0, bombLeft: 0 });
  gainFury(30);
  game.score += 1000 * (BOSS_ORDER.indexOf(boss.key!) + 1);
  bossVoice('hurt');
  bossDeathShow(afterBoss);
}

export function afterBoss() {
  if (run.active) {
    finishRunBoss();
    return;
  }
  if (isHardBoss()) {
    const level = DIFFICULTY_KEYS.indexOf(settings.bossLevel) + 1;
    settings.bossWins[boss.key!] = Math.max(settings.bossWins[boss.key!] || 0, level);
    save('boss-wins', JSON.stringify(settings.bossWins));
    winBattle(BOSSES[boss.key!].name + ' повержен!');
    return;
  }
  if (++boss.round === BOSS_ORDER.length) {
    boss.round = 0;
    save(
      'boss-campaign',
      Math.max(loadNumber('boss-campaign', 0), DIFFICULTY_KEYS.indexOf(settings.bossLevel) + 1),
    );
    winBattle('Все боссы повержены!');
    return;
  }
  // следующий босс: поле чистое, ресурсы и серия остаются
  game.grid = game.grid.map(r => r.map(() => null));
  enterBoss(BOSS_ORDER[boss.round]);
  spawnPiece();
  drawGame();
}

export function winBattle(text: string) {
  boss.finished = true;
  game.state = 'over';
  saveRecord();
  showVictory(text);
}
