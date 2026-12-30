/** вся страница */
import { BodyState } from './body-state';
import { lazyPart } from './common/lazy-part';
import { Achievements } from './dialogs/achievements';
import { Bestiary } from './dialogs/bestiary';
import { Guide } from './dialogs/guide';
import { PatchNotes } from './dialogs/patch-notes';
import { Settings } from './dialogs/settings';
import { useGameState } from './hooks/use-game-state';
import { AchievementToasts } from './panels/achievement-toasts';
import { TopBar } from './panels/top-bar';
import { GameScreen } from './screens/game';
import { MenuScreen } from './screens/menu';
import { SetupScreen } from './screens/setup';
import { uiState } from './state';

const BattleScreen = lazyPart(() => import('./screens/battle').then(m => m.BattleScreen));
const LegendScreen = lazyPart(() => import('./screens/legend').then(m => m.LegendScreen));
const ClimbScreen = lazyPart(() => import('./screens/climb').then(m => m.ClimbScreen));
const UpgraderScreen = lazyPart(() => import('./screens/upgrader').then(m => m.UpgraderScreen));
const ChoiceScreen = lazyPart(() => import('./screens/choice').then(m => m.ChoiceScreen));

// Холсты без содержимого рисуют canvas и effects: React только ставит их на страницу.
export const App = () => (
  <>
    <BodyState />
    <canvas id="scene" aria-hidden="true" />
    <main className="app">
      <TopBar />
      <OpenScreen />
      <GameScreen />
    </main>
    <ChoiceScreen />
    <UpgraderScreen />
    <div id="flash" aria-hidden="true" />
    <canvas id="throws" aria-hidden="true" hidden />
    <canvas id="epic" aria-hidden="true" />
    <PatchNotes />
    <Achievements />
    <Bestiary />
    <Guide />
    <Settings />
    <AchievementToasts />
  </>
);

// экран есть на странице, только пока открыт: при новом открытии он сам перечитает рекорды
function OpenScreen() {
  const screen = useGameState(() => uiState.screen);
  if (screen === 'menu') return <MenuScreen />;
  if (screen === 'setup') return <SetupScreen />;
  if (screen === 'boss') return <BattleScreen />;
  if (screen === 'legend') return <LegendScreen />;
  if (screen === 'climb') return <ClimbScreen />;
  return null;
}
