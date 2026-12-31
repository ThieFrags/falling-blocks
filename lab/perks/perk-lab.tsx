/** Стенд причмочек на /perks.html. Игра и каталог читают одну сборку. */
import { useLayoutEffect, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import { game, run } from '../../src/domain/state/state';
import { $, dropFocus } from '../../src/app/common/dom';
import { createGame } from '../../src/app/composition/create-game';
import { drawScene } from '../../src/app/canvas/scenery/scene';
import { useGameState } from '../../src/app/ui/hooks/use-game-state';
import { openScreen } from '../../src/app/ui/state';
import { themeStyle } from '../../src/app/ui/theme';
import { Build, Catalog } from './catalog';
import { Journal } from './journal';
import { SOUVENIR_IDS } from './loadout';
import { TrialControls, TrialSetup } from './trial-controls';

function Heading() {
  const scene = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => drawScene(scene.current!, 190, 44, 'tower'), []);
  return (
    <header className="perk-heading">
      <canvas ref={scene} aria-hidden="true" />
      <h1>Стенд причмочек</h1>
      <p>Собери набор и проверь его в рогалике или «Подъёме».</p>
    </header>
  );
}

function PerkLab() {
  const testing = useGameState(() => game.state !== 'idle');
  return (
    <div className={testing ? 'perk-lab testing' : 'perk-lab'} style={themeStyle('tower')}>
      {testing ? <TrialControls /> : <Heading />}
      <Catalog />
      {!testing && (
        <aside className="perk-sidebar">
          <Build />
          <TrialSetup />
        </aside>
      )}
      <Journal />
    </div>
  );
}

// Прогресс, настройки и рекорды тестовой игры живут только до закрытия страницы.
const saves = new Map([
  ['guide', '1'],
  ['guide-modes', 'rogue,climb'],
  ['mode', 'rogue'],
  ['music', 'off'],
  ['glow', 'off'],
  ['crt', 'off'],
]);
createGame({
  load: key => saves.get(key) ?? null,
  save: (key, value) => saves.set(key, value),
});
run.active = true; // лимит редких нужен ещё при сборке в каталоге
run.souvenirs = [...SOUVENIR_IDS];
openScreen('game');
const panel = $('perks');
// Поиск и журнал не должны управлять полем. После клика пробел снова сбрасывает фигуру.
panel.addEventListener('keydown', e => e.stopPropagation());
panel.addEventListener('click', e => {
  if (e.detail && document.activeElement?.matches('button')) dropFocus();
});
createRoot(panel).render(<PerkLab />);
