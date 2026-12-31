/** босс во время боя: спрайт, здоровье, что кидает, какие пакости действуют */
import { useLayoutEffect, useRef } from 'react';
import type { BossKey, ThrowKind } from '../../../domain/types';
import { keys } from '../../../domain/common/utils';
import { BOSSES, BOSS_ORDER, THROWABLES } from '../../../domain/content/bosses';
import { boss, run } from '../../../domain/state/state';
import {
  bossTricks,
  ghosts,
  isBossFight,
  isEnraged,
  isHardBoss,
  isJunkPaused,
  isStalling,
  junkPause,
  notchShares,
} from '../../../domain/rules/boss';
import { difficulty } from '../../../domain/rules/difficulty';
import { BOSS_H, BOSS_W, drawBossSprite } from '../../canvas/sprites/boss-sprites';
import { drawLoot } from '../../canvas/field/theft';
import { SPRITE_SIZE, drawSpin } from '../../canvas/items/voxels';
import { Bar } from '../common/bar';
import { ThrowableRow } from '../common/throwable-row';
import { useGameState } from '../hooks/use-game-state';
import { useFrame, useSprite } from '../hooks/use-paint';

const SIDE_SWITCH = 0.35; // Король ушёл вправо дальше этого: призрак встаёт слева

// Холст на странице всегда: по нему эффекты узнают, откуда летят предметы и где взрывается босс.
export function BossSprite() {
  const isFight = useGameState(isBossFight);
  const isSecond = useGameState(() => boss.isSecondPhase);
  const canvas = useRef<HTMLCanvasElement>(null);
  useFrame(() => {
    if (isBossFight()) canvas.current!.style.setProperty('--at', boss.x.toFixed(3)); // едет вслед за boss.x
  });
  useSprite(time => {
    if (!boss.key) return;
    drawBossSprite(canvas.current!, boss.key, time, isEnraged());
    drawLoot(canvas.current!);
  });
  return (
    <canvas
      id="bossSprite"
      width={BOSS_W}
      height={BOSS_H}
      role="img"
      aria-label="Босс"
      hidden={!isFight}
      data-phase={isSecond ? 2 : undefined}
      ref={canvas}
    />
  );
}

// призрак, которого позвал Король: встаёт у него за плечом, со стороны середины поля
export function BossGhost() {
  const key = useGameState(() => boss.summon?.key ?? null);
  const isFading = useGameState(() => boss.summon?.stage === 'fade');
  return key && <Ghost key={key} of={key} isFading={isFading} />;
}

function Ghost({ of, isFading }: { of: BossKey; isFading: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  useFrame(() => {
    box.current!.style.setProperty('--at', boss.x.toFixed(3));
    box.current!.style.setProperty('--ghost', boss.x > SIDE_SWITCH ? '-1' : '1');
  });
  useSprite(time => drawBossSprite(canvas.current!, of, time, true));
  return (
    <div id="bossGhost" data-fading={isFading || undefined} aria-hidden="true" ref={box}>
      <canvas width={BOSS_W} height={BOSS_H} ref={canvas} />
    </div>
  );
}

export function BossHealth() {
  const name = useGameState(() => boss.key && BOSSES[boss.key].name);
  const hp = useGameState(() => `${boss.hp} / ${boss.maxHp}`);
  const round = useGameState(describeRound);
  const isAngry = useGameState(isEnraged);
  return (
    <div id="bossbox" className={isAngry ? 'rage' : undefined}>
      <div className="boss-info">
        <strong id="bossName">{name}</strong>
        <div className="hp" aria-hidden="true">
          <Bar id="bossHp" percent={() => (boss.hp / boss.maxHp) * 100} />
          <Notches />
        </div>
        <JunkTimer />
        <span>
          <b id="bossHpText">{hp}</b> <em id="bossRound">{round}</em>
        </span>
      </div>
    </div>
  );
}

// на каждой засечке босс применит приём; пройденные гаснут
function Notches() {
  useGameState(() => notchShares().length);
  const passed = useGameState(() => boss.notchesPassed);
  return notchShares().map((share, i) => (
    <span
      className="notch"
      key={i}
      data-passed={i < passed || undefined}
      style={{ left: `${share * 100}%` }}
    />
  ));
}

// когда снизу поднимется мусор; целые проценты: чаще перерисовывать незачем
function JunkTimer() {
  const isPaused = useGameState(isJunkPaused);
  const isFast = useGameState(isStalling) && !isPaused;
  return (
    <div className="junk-timer" data-fast={isFast || undefined} data-paused={isPaused || undefined}>
      <span>{isPaused ? 'Мусор ждёт' : 'Мусор'}</span>
      <div aria-hidden="true">
        <Bar
          id="bossJunk"
          percent={() => (boss.key ? Math.round(100 - (boss.junkLeft / junkPause(boss.key)) * 100) : 0)}
        />
      </div>
    </div>
  );
}

function describeRound() {
  const phase = boss.isSecondPhase && boss.key && BOSSES[boss.key].phase;
  if (phase) return 'фаза 2: ' + phase.name.toLowerCase();
  if (run.active) return 'этаж ' + run.floor;
  const round = isHardBoss() ? 'усиленный' : `раунд ${boss.round + 1} из ${BOSS_ORDER.length}`;
  return `${round}, ${difficulty().name.toLowerCase()}`;
}

// виден только на широком экране, см. styles/boss
export function BossKit() {
  useGameState(() => boss.key && bossTricks().join()); // список каждый раз новый
  const isSecond = useGameState(() => boss.isSecondPhase); // во второй фазе предметов нет
  const hasGhosts = useGameState(() => ghosts().length > 0);
  if (!boss.key) return null;
  return (
    <aside className="panel" id="bossKit">
      <h2>На засечках</h2>
      {hasGhosts ? (
        <p className="note">Король зовёт призрака павшего босса с его правилом.</p>
      ) : (
        <div className="boss-kit-list">
          {bossTricks().map((kind, i) => (
            <ThrowableRow key={kind} kind={kind} shift={i * 0.3} isTrick />
          ))}
        </div>
      )}
      {!isSecond && (
        <>
          <h2>Изредка кидает</h2>
          <div className="boss-kit-list">
            {BOSSES[boss.key].items.map((kind, i) => (
              <ThrowableRow key={kind} kind={kind} shift={i * 0.3} />
            ))}
          </div>
        </>
      )}
    </aside>
  );
}

const activeCurses = (): [kind: ThrowKind, left: string | number][] => [
  ...keys(boss.curses).map((kind): [ThrowKind, number] => [kind, Math.ceil(boss.curses[kind]! / 1000)]),
  ...(boss.slippery ? [['banana', '×' + boss.slippery] as [ThrowKind, string]] : []),
  ...(boss.bombLeft ? [['bomb', '×' + boss.bombLeft] as [ThrowKind, string]] : []),
];

export function Curses() {
  useGameState(() => activeCurses().join()); // список каждый раз новый
  return (
    <div className="panel" id="curses">
      <h2>Пакости</h2>
      <div id="curseList">
        {activeCurses().map(([kind, left]) => (
          <div className="curse" title={THROWABLES[kind].name} key={kind}>
            <CursePicture kind={kind} />
            <b>{left}</b>
          </div>
        ))}
      </div>
    </div>
  );
}

function CursePicture({ kind }: { kind: ThrowKind }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const c = canvas.current!.getContext('2d')!;
    c.clearRect(0, 0, SPRITE_SIZE, SPRITE_SIZE);
    drawSpin(c, kind, SPRITE_SIZE / 2, SPRITE_SIZE / 2, SPRITE_SIZE, 0.04);
  }, [kind]);
  return <canvas width={SPRITE_SIZE} height={SPRITE_SIZE} ref={canvas} />;
}
