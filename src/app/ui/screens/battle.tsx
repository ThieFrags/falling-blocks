/** выбор босса, сложности и вопросов */
import { useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { BossKey } from '../../../domain/types';
import { DIFFICULTIES, DIFFICULTY_KEYS } from '../../../domain/config/shared/difficulty-levels';
import { HARD_BOSS } from '../../../domain/config/modes/boss-fight';
import { BOSSES, BOSS_ORDER, isBossKey } from '../../../domain/content/bosses';
import { loadNumber } from '../../../domain/ports/saves';
import { plural, secondsShort } from '../../../domain/common/utils';
import { bossLevel, junkPause } from '../../../domain/rules/boss';
import { boss, settings } from '../../../domain/state/state';
import { selectBossMode } from '../../../domain/mechanics/bosses/campaign';
import { openMenu, startGame } from '../../../domain/mechanics/match/match';
import { BOSS_H, BOSS_W, drawBossSprite } from '../../canvas/sprites/boss-sprites';
import { el } from '../../common/dom';
import { DifficultyPicker } from '../common/difficulty-picker';
import { QuestionPicker } from '../common/question-picker';
import { ThrowableRow } from '../common/throwable-row';
import { useGameState } from '../hooks/use-game-state';
import { useSprite } from '../hooks/use-paint';
import { setBossLevel } from '../settings';
import { themeStyle } from '../theme';

// Экран перед боем: БОСС РАШ (в коде campaign) или отдельный босс, и с какими вопросами.
export function BattleScreen() {
  const level = useGameState(() => settings.bossLevel);
  return (
    <section className="menu" id="bossScreen" data-shake>
      <h2 className="screen-title">Битва с боссом</h2>
      <div id="bossCards" role="group" aria-label="С кем драться">
        <CampaignCard />
        {BOSS_ORDER.map((key, i) => (
          <SingleBossCard key={key} bossKey={key} index={i} />
        ))}
      </div>
      <About />
      <div className="options">
        <DifficultyPicker current={level} onPick={setBossLevel} />
        <QuestionPicker mode="boss" />
      </div>
      <div className="menu-actions">
        <button className="btn primary big" id="bossPlay" type="button" onClick={startGame}>
          В бой
        </button>
        <button className="btn" id="bossBack" type="button" onClick={openMenu}>
          Назад
        </button>
      </div>
    </section>
  );
}

interface BossCardProps {
  mode: 'campaign' | BossKey;
  name: string;
  won: number; // самая высокая пройденная сложность, 0: побед не было
  children: ReactNode; // картинка
}

function BossCard({ mode, name, won, children }: BossCardProps) {
  const isSelected = useGameState(() => boss.mode === mode);
  return (
    <button
      className={won ? 'boss-card won' : 'boss-card'}
      type="button"
      data-mode={mode}
      data-won={won ? '★ ' + DIFFICULTIES[DIFFICULTY_KEYS[won - 1]].name.toLowerCase() : ''}
      aria-pressed={isSelected}
      style={mode === 'campaign' ? undefined : themeStyle(BOSSES[mode].theme)}
      onClick={() => selectBossMode(mode)}
    >
      {children}
      <strong>{name}</strong>
    </button>
  );
}

// каждый босс качается в своей фазе, выбранный в ярости
const drawPortrait = (canvas: HTMLCanvasElement, key: BossKey, index: number, time: number) =>
  drawBossSprite(canvas, key, time + index * 420, boss.mode === key);

function CampaignCard() {
  const [won] = useState(() => loadNumber('boss-campaign', 0));
  const [sprite] = useState(() => el('canvas'));
  const crowd = useRef<HTMLCanvasElement>(null);
  useSprite(time => {
    const c = crowd.current!.getContext('2d')!;
    c.clearRect(0, 0, BOSS_W * BOSS_ORDER.length, BOSS_H);
    BOSS_ORDER.forEach((key, i) => {
      drawPortrait(sprite, key, i, time);
      c.drawImage(sprite, i * BOSS_W, 0);
    });
  });
  return (
    <BossCard mode="campaign" name="БОСС РАШ: все семь подряд" won={won}>
      <canvas className="crowd" width={BOSS_W * BOSS_ORDER.length} height={BOSS_H} ref={crowd} />
    </BossCard>
  );
}

function SingleBossCard({ bossKey, index }: { bossKey: BossKey; index: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useSprite(time => drawPortrait(canvas.current!, bossKey, index, time));
  return (
    <BossCard mode={bossKey} name={BOSSES[bossKey].name} won={settings.bossWins[bossKey] ?? 0}>
      <canvas data-boss={bossKey} ref={canvas} />
    </BossCard>
  );
}

function About() {
  const mode = useGameState(() => boss.mode);
  const levelHp = useGameState(() => bossLevel().hp);
  if (!isBossKey(mode))
    return (
      <div className="panel" id="bossAbout">
        <p id="bossAboutText">
          Одна жизнь на всех семерых. Проиграешь — начнёшь с Гада. За каждого второго босса получишь по заряду
          каждого сувенира. Заряды копятся.
        </p>
      </div>
    );
  const { hp, tricks, items } = BOSSES[mode];
  const junk = secondsShort(junkPause(mode));
  const notches = plural(bossLevel().notches, 'приём', 'приёма', 'приёмов');
  return (
    <div className="panel" id="bossAbout">
      <p id="bossAboutText">
        Усиленный бой: {Math.round(hp * levelHp * HARD_BOSS.hp)} здоровья, {notches}, мусор снизу раз в {junk}{' '}
        с. Предметы летят быстрее, чем в БОСС РАШ. Бой без сувениров.
      </p>
      <div id="bossAboutItems">
        {tricks.map((kind, i) => (
          <ThrowableRow key={kind} kind={kind} shift={i * 0.3} isTrick />
        ))}
        {items.map((kind, i) => (
          <ThrowableRow key={kind} kind={kind} shift={i * 0.3} />
        ))}
      </div>
    </div>
  );
}
