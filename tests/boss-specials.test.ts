// Особые атаки боссов: Гад подменяет фигуру в очереди.
import { beforeEach, describe, expect, it } from 'vitest';
import { BOSS_THROW } from '../src/domain/config/modes/boss-fight';
import { PIECE_SWAP, SPECIAL_ATTACK } from '../src/domain/config/modes/boss-specials';
import { PIECE } from '../src/domain/config/shared/piece-shapes';
import { boss, game } from '../src/domain/state/state';
import { createPiece } from '../src/domain/engine/pieces';
import { spawnPiece } from '../src/domain/engine/lock';
import { defeatBoss, healBoss, tickBoss } from '../src/domain/mechanics/bosses/boss';
import { startMatch } from './helpers';

const { I, O, T, S, Z, J } = PIECE;
const shapes = () => game.queue.map(p => p.t);
const setQueue = (...queue: number[]) => (game.queue = queue.map(t => createPiece(t)));
// без бросков: подарок Гада сам умеет портить фигуры
function wait(ms: number) {
  for (let t = 0; t < ms; t += 50) {
    boss.timer = BOSS_THROW.firstPauseMs;
    tickBoss(50);
  }
}
const wound = () => (boss.hp = boss.maxHp / 2);

beforeEach(() => {
  startMatch('boss'); // первый в БОСС РАШ всегда Гад
  expect(boss.key).toBe('clown');
  setQueue(O, S, T, I, J);
});

describe('Гад подменяет фигуру', () => {
  it('пока здоровья больше половины, очередь цела', () => {
    wait(30000);
    expect([boss.swap, shapes()]).toEqual([null, [O, S, T, I, J]]);
  });

  it('метит палку, через 5 секунд на её месте зигзаг', () => {
    wound();
    wait(SPECIAL_ATTACK.firstPauseMs);
    expect(boss.swap).toMatchObject({ piece: game.queue[3], isDone: false });
    wait(PIECE_SWAP.warningMs - 100);
    expect(shapes()).toEqual([O, S, T, I, J]);
    wait(100);
    expect([S, Z]).toContain(shapes()[3]);
    expect(shapes().filter((_, place) => place !== 3)).toEqual([O, S, T, J]);
  });

  it('ближайшую фигуру не трогает, а зигзаги ему не нужны', () => {
    setQueue(I, S, Z, S, I);
    wound();
    wait(30000);
    expect([boss.swap, shapes()]).toEqual([null, [I, S, Z, S, I]]);
  });

  it('радужная клетка остаётся на новой фигуре', () => {
    game.queue[3] = createPiece(I, 2);
    wound();
    wait(SPECIAL_ATTACK.firstPauseMs + PIECE_SWAP.warningMs);
    expect(game.queue[3].mark).toBe(2);
    expect(game.queue[3].m.flat()).toContain(2);
  });

  it('фигура вышла на поле раньше: спасена', () => {
    wound();
    wait(SPECIAL_ATTACK.firstPauseMs);
    const { piece } = boss.swap!;
    for (let n = 0; n < 4; n++) spawnPiece();
    expect(game.piece).toBe(piece);
    wait(PIECE_SWAP.warningMs);
    expect([boss.swap, game.piece.t]).toEqual([null, I]);
  });

  it('повторяется после паузы, а вылеченный босс перестаёт', () => {
    wound();
    wait(SPECIAL_ATTACK.firstPauseMs + PIECE_SWAP.warningMs + PIECE_SWAP.flashMs);
    expect(boss.swap).toBe(null);
    wait(SPECIAL_ATTACK.pauseMs - 100);
    expect(boss.swap).toBe(null);
    healBoss(20);
    wait(5000);
    expect(boss.swap).toBe(null);
    wound();
    wait(100);
    expect(boss.swap).not.toBe(null);
  });

  it('очередь закрыта пчёлами: ждёт, пока её станет видно', () => {
    wound();
    boss.curses.hive = 8000;
    wait(7000);
    expect(boss.swap).toBe(null);
    wait(2500);
    expect(boss.swap).not.toBe(null);
  });

  it('босс побеждён: метка исчезает', () => {
    wound();
    wait(SPECIAL_ATTACK.firstPauseMs);
    defeatBoss();
    expect(boss.swap).toBe(null);
  });
});
