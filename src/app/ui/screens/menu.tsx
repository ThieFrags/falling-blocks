/** меню: выбор пака */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { PackKey } from '../../../domain/types';
import { keys } from '../../../domain/common/utils';
import { RHYTHM_MODES } from '../../../domain/config/modes/rhythm-timing';
import { RUN_FLOORS } from '../../../domain/config/modes/rogue-floors';
import { PACKS } from '../../../domain/content/packs';
import { loadNumber } from '../../../domain/ports/saves';
import { isRhythm } from '../../../domain/rules/rhythm';
import { climb, game, settings } from '../../../domain/state/state';
import { openSelectedPack, selectPack } from '../../../domain/mechanics/match/match';
import { drawBossSprite } from '../../canvas/sprites/boss-sprites';
import { drawScene } from '../../canvas/scenery/scene';
import { el } from '../../common/dom';
import { Chips } from '../common/chips';
import { AchievementsButton } from '../dialogs/achievements';
import { openGuide } from '../guide';
import { useGameState } from '../hooks/use-game-state';
import { setRhythmMode } from '../settings';
import { themeStyle } from '../theme';

// Дольше браузер второго клика не ждёт. До этого карточки должны стоять на месте, иначе он попадёт в соседнюю
const DOUBLE_CLICK_MS = 500;
const RHYTHM_OPTIONS = keys(RHYTHM_MODES).map(key => [key, RHYTHM_MODES[key].name] as const);

export function MenuScreen() {
  const hasRhythm = useLate(useGameState(isRhythm), DOUBLE_CLICK_MS);
  const best = useGameState(() => game.best);
  return (
    <section className="menu" id="menuScreen" data-shake>
      <h1>Падающие блоки</h1>
      <div id="packs" role="group" aria-label="Пак вопросов">
        {keys(PACKS).map(key => (
          <PackCard key={key} pack={key} />
        ))}
      </div>
      {hasRhythm && <RhythmModes />}
      <div className="menu-actions">
        <button className="btn primary big" id="play" type="button" onClick={openSelectedPack}>
          Играть
        </button>
        <button className="btn" id="help2" type="button" onClick={openGuide}>
          Как играть и бонусы
        </button>
        <AchievementsButton />
      </div>
      <p id="menuBest">{best > 0 && 'Рекорд ' + best.toLocaleString('ru')}</p>
    </section>
  );
}

// то же значение, но смена видна с задержкой
function useLate<T>(value: T, delay: number) {
  const [late, setLate] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setLate(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return late;
}

function PackCard({ pack }: { pack: PackKey }) {
  const { name, music, stars, theme } = PACKS[pack];
  const isSelected = useGameState(() => game.pack === pack);
  const [info] = useState(() => packInfo(pack)); // меню открывается заново после каждой партии
  const view = useRef<HTMLCanvasElement>(null);

  useLayoutEffect(() => {
    drawScene(view.current!, 96, 44, theme);
    if (PACKS[pack].boss) drawBossCrowd(view.current!);
  }, [pack, theme]);

  return (
    <button
      className="pack"
      type="button"
      data-pack={pack}
      aria-pressed={isSelected}
      style={themeStyle(theme)}
      title="Двойной клик: играть"
      onClick={() => selectPack(pack)}
      onDoubleClick={openSelectedPack} // пак уже выбран первым кликом
    >
      <canvas className="pack-view" ref={view} />
      <strong>{name}</strong>
      <span className="pack-info">{info}</span>
      <span className="stars">{describeStars(stars)}</span>
      <span className="pack-music">♪ {music}</span>
    </button>
  );
}

// лучший этаж на карточке рогалика, ступень и осколки на карточке «Подъёма»
function packInfo(pack: PackKey) {
  if (pack === 'rogue') {
    const best = loadNumber('run-best', 0);
    if (best > RUN_FLOORS) return 'забег пройден!';
    if (best) return `лучший этаж: ${best} из ${RUN_FLOORS}`;
  }
  if (pack === 'climb' && (climb.best || climb.shards))
    return `ступень ${climb.open}, осколков: ${climb.shards}`;
  return PACKS[pack].info;
}

function describeStars(stars: number) {
  if (!stars) return 'разминка';
  return stars > 5 ? '★★★★★+' : '★'.repeat(stars) + '☆'.repeat(5 - stars);
}

// боссы на карточке битвы
function drawBossCrowd(view: HTMLCanvasElement) {
  const c = view.getContext('2d')!,
    sprite = el('canvas');
  for (const [look, x] of [
    ['octopus', -16],
    ['king', 56],
    ['clown', 20],
  ] as const) {
    drawBossSprite(sprite, look, 900);
    c.drawImage(sprite, x, 0);
  }
}

// мягкий ритм или хардкор, только у ритм-паков
function RhythmModes() {
  const mode = useGameState(() => settings.rhythmMode);
  return (
    <fieldset className="chips" id="rhythmMode">
      <legend>Режим ритма</legend>
      <Chips
        id="rhythmModeList"
        name="rhythm-mode"
        options={RHYTHM_OPTIONS}
        current={mode}
        onPick={setRhythmMode}
      />
      <p id="rhythmModeText">{RHYTHM_MODES[mode].text}</p>
    </fieldset>
  );
}
