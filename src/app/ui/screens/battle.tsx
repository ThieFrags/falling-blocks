/** выбор босса, сложности и вопросов */
import { useLayoutEffect, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import type { BossKey, LegendKey } from '../../../domain/types';
import { DIFFICULTIES, DIFFICULTY_KEYS } from '../../../domain/config/shared/difficulty-levels';
import { HARD_BOSS } from '../../../domain/config/modes/boss-fight';
import { BOSSES, BOSS_ORDER, isBossKey } from '../../../domain/content/bosses';
import { loadNumber } from '../../../domain/ports/saves';
import { plural, secondsShort } from '../../../domain/common/utils';
import { bossLevel, junkPause } from '../../../domain/rules/boss';
import { boss, legend, settings } from '../../../domain/state/state';
import { selectBossMode } from '../../../domain/mechanics/bosses/campaign';
import { selectLegend } from '../../../domain/mechanics/legends/legend-control';
import { LEGENDS, LEGEND_ORDER } from '../../../domain/mechanics/legends/legend-list';
import { legendRushWins, legendWins, startLegend } from '../../../domain/mechanics/legends/legend-match';
import { openMenu, startGame } from '../../../domain/mechanics/match/match';
import { BOSS_H, BOSS_W, drawBossSprite, showBoss } from '../../canvas/sprites/boss-sprites';
import { LEGEND_VIEWS } from '../../canvas/legends/legend-views';
import { portraitOf } from '../../effects/legends/portraits';
import { el } from '../../common/dom';
import { DifficultyPicker } from '../common/difficulty-picker';
import { QuestionPicker } from '../common/question-picker';
import { ThrowableRow } from '../common/throwable-row';
import { useGameState } from '../hooks/use-game-state';
import { useSprite } from '../hooks/use-paint';
import { setBossLevel } from '../settings';
import { themeStyle } from '../theme';
import type { Brush } from '../../canvas/pixi/brush';
import { paintCanvas } from '../../canvas/pixi/page-canvas';

// Экран перед боем: БОСС РАШ (в коде campaign) или отдельный босс, и с какими вопросами.
export function BattleScreen() {
  const level = useGameState(() => settings.bossLevel);
  const isLegend = useGameState(() => legend.choice !== null);
  return (
    <section className="menu" id="bossScreen" data-shake>
      <h2 className="screen-title">Битва с боссом</h2>
      <div id="bossCards" role="group" aria-label="С кем драться">
        <CampaignCard />
        {BOSS_ORDER.map((key, i) => (
          <SingleBossCard key={key} bossKey={key} index={i} />
        ))}
      </div>
      <div id="legendCards" role="group" aria-label="Легендарные боссы">
        <LegendRushCard />
        {LEGEND_ORDER.map(key => (
          <LegendCard key={key} of={key} />
        ))}
      </div>
      {isLegend ? (
        <AboutLegend />
      ) : (
        <>
          <About />
          <div className="options">
            <DifficultyPicker current={level} onPick={setBossLevel} />
            <QuestionPicker mode="boss" />
          </div>
        </>
      )}
      <div className="menu-actions">
        <button
          className="btn primary big"
          id="bossPlay"
          type="button"
          onClick={isLegend ? startLegend : startGame}
        >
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
  const isSelected = useGameState(() => !legend.choice && boss.mode === mode);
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
const lookOf = (key: BossKey, index: number, time: number) =>
  [key, time + index * 420, boss.mode === key] as const;

function CampaignCard() {
  const [won] = useState(() => loadNumber('boss-campaign', 0));
  const [sprites] = useState(() => BOSS_ORDER.map(() => el('canvas')));
  const crowd = useRef<HTMLCanvasElement>(null);
  useSprite(time => {
    BOSS_ORDER.forEach((key, i) => drawBossSprite(sprites[i], ...lookOf(key, i, time)));
    paintCanvas(crowd.current!, c => sprites.forEach((sprite, i) => c.drawImage(sprite, i * BOSS_W, 0)));
  });
  return (
    <BossCard mode="campaign" name="БОСС РАШ: все семь подряд" won={won}>
      <canvas className="crowd" width={BOSS_W * BOSS_ORDER.length} height={BOSS_H} ref={crowd} />
    </BossCard>
  );
}

function SingleBossCard({ bossKey, index }: { bossKey: BossKey; index: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useSprite(time => showBoss(canvas.current!, ...lookOf(bossKey, index, time)));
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

const FACE = { width: 72, height: 62 };

// портрет целиком по центру карточки
function drawFace(c: Brush, key: LegendKey, left: number) {
  const face = portraitOf(key),
    size = Math.min(FACE.width / face.width, FACE.height / face.height) * 0.96,
    [width, height] = [face.width * size, face.height * size];
  c.drawImage(face, left + (FACE.width - width) / 2, (FACE.height - height) / 2, width, height);
}

interface LegendButtonProps {
  choice: 'rush' | LegendKey;
  name: string;
  isWon: boolean;
  accent?: string;
  faces: LegendKey[];
}

const FACE_DENSITY = 2;

function LegendButton({ choice, name, isWon, accent, faces }: LegendButtonProps) {
  const isSelected = useGameState(() => legend.choice === choice);
  const canvas = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    paintCanvas(canvas.current!, c => {
      c.scale(FACE_DENSITY, FACE_DENSITY);
      faces.forEach((key, i) => drawFace(c, key, i * FACE.width));
    });
  });
  return (
    <button
      className={isWon ? 'boss-card won' : 'boss-card'}
      type="button"
      data-legend={choice}
      data-won="★"
      aria-pressed={isSelected}
      style={accent ? ({ '--boss-accent': accent } as CSSProperties) : undefined}
      onClick={() => selectLegend(choice)}
    >
      <canvas
        ref={canvas}
        width={FACE.width * faces.length * FACE_DENSITY}
        height={FACE.height * FACE_DENSITY}
      />
      <strong>{name}</strong>
    </button>
  );
}

function LegendRushCard() {
  const [wins] = useState(legendRushWins);
  return (
    <LegendButton
      choice="rush"
      name="ЛЕГЕНДАРНЫЙ БОСС РАШ: все шесть подряд"
      isWon={wins > 0}
      faces={LEGEND_ORDER}
    />
  );
}

function LegendCard({ of }: { of: LegendKey }) {
  const [isWon] = useState(() => legendWins().includes(of));
  return (
    <LegendButton
      choice={of}
      name={LEGENDS[of].name}
      isWon={isWon}
      accent={LEGEND_VIEWS[of].accent}
      faces={[of]}
    />
  );
}

function AboutLegend() {
  const choice = useGameState(() => legend.choice);
  if (!choice) return null;
  if (choice === 'rush')
    return (
      <div className="panel" id="bossAbout">
        <p id="bossAboutText">
          Одна жизнь на всех шестерых, последней ждёт Сингулярность. Проиграешь — начнёшь с Магнитуды. Поле
          очищается перед каждым боссом. Сложности, вопросов и сувениров здесь нет.
        </p>
      </div>
    );
  const { line, hp, phases } = LEGENDS[choice];
  return (
    <div className="panel" id="bossAbout">
      <p id="bossAboutText">
        «{line}» {hp} здоровья, {plural(phases.length, 'фаза', 'фазы', 'фаз')}. {phases[0].rule}
      </p>
    </div>
  );
}
