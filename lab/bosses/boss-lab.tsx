/** Стенд боссов на /bosses.html: облик, механики и бой. В игру отсюда ничего не попадает. */
import { createRoot } from 'react-dom/client';
import { $, dropFocus } from '../../src/app/common/dom';
import { loadGraphics } from '../../src/app/canvas/pixi/page-canvas';
import { Tabs } from '../../src/app/ui/common/tabs';
import { notifyUi, useGameState } from '../../src/app/ui/hooks/use-game-state';
import { tickPainters } from '../../src/app/ui/hooks/use-paint';
import { ArenaCanvas, Health, Queue } from '../../src/app/ui/legends/arena';
import { themeStyle } from '../../src/app/ui/theme';
import { TABS, arena, countPaint, lab, openBoss, openFromAddress, openTab, tickLab } from './arena-state';
import { Clock, FightPanel, LookPanel, MechanicsPanel } from './controls';
import { initKeys, tickHeld } from './keys';
import { Remarks } from './remarks';
import { ROSTER } from './roster';
import { SoundPanel, initSound } from './sound-panel';

const PANELS = { look: LookPanel, mechanics: MechanicsPanel, fight: FightPanel };

function BossLab() {
  const boss = useGameState(() => lab.boss);
  const tab = useGameState(() => lab.tab);
  const Panel = PANELS[tab];
  return (
    <div className="boss-lab" style={themeStyle('tower')}>
      <nav aria-label="Боссы">
        {ROSTER.map(({ legend, view }, i) => (
          <button
            key={legend.key}
            type="button"
            data-boss={legend.key}
            aria-pressed={i === boss}
            style={{ '--accent': view.accent } as React.CSSProperties}
            onClick={() => openBoss(i)}
          >
            {legend.name}
          </button>
        ))}
      </nav>
      <main>
        <Health of={arena} />
        <div className="boss-stage">
          <ArenaCanvas of={arena} onPaint={countPaint} />
          {tab !== 'look' && <Queue of={arena} />}
        </div>
      </main>
      <aside className="boss-panel">
        <Tabs id="tabs" label="Что смотрим" tabs={TABS} current={tab} onSelect={openTab} />
        <Clock />
        <Panel />
        <SoundPanel />
        <Remarks />
      </aside>
    </div>
  );
}

const MAX_FRAME_MS = 50; // вкладка подвисла: бой не перескакивает
let lastFrame = 0;

function frame(time: number) {
  const ms = Math.min(time - lastFrame, MAX_FRAME_MS);
  lastFrame = time;
  if (!lab.isPaused) tickHeld(ms);
  tickLab(ms);
  notifyUi();
  tickPainters(time);
  requestAnimationFrame(frame);
}

loadGraphics(localStorage.getItem('blocks-gpu'));
openFromAddress();
initKeys();
initSound();
addEventListener('hashchange', openFromAddress);
// После клика мышью пробел снова сбрасывает фигуру, а не нажимает кнопку
$('bosses').addEventListener('click', e => {
  if (e.detail && document.activeElement?.matches('button, input[type="checkbox"]')) dropFocus();
});
createRoot($('bosses')).render(<BossLab />);
requestAnimationFrame(frame);
Object.assign(window, { __bossLab: lab }); // для проверок и консоли
