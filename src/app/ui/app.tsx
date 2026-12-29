/** вся страница */
import { BodyState } from './body-state';
import { Achievements } from './dialogs/achievements';
import { Guide } from './dialogs/guide';
import { PatchNotes } from './dialogs/patch-notes';
import { Settings } from './dialogs/settings';
import { useGameState } from './hooks/use-game-state';
import { AchievementToasts } from './panels/achievement-toasts';
import { TopBar } from './panels/top-bar';
import { BattleScreen } from './screens/battle';
import { ChoiceScreen } from './screens/choice';
import { ClimbScreen } from './screens/climb';
import { GameScreen } from './screens/game';
import { MenuScreen } from './screens/menu';
import { uiState } from './state';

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
    <div id="flash" aria-hidden="true" />
    <canvas id="throws" aria-hidden="true" hidden />
    <canvas id="epic" aria-hidden="true" />
    <PatchNotes />
    <Achievements />
    <Guide />
    <Settings />
    <AchievementToasts />
  </>
);

// экран есть на странице, только пока открыт: при новом открытии он сам перечитает рекорды
function OpenScreen() {
  const screen = useGameState(() => uiState.screen);
  if (screen === 'menu') return <MenuScreen />;
  if (screen === 'boss') return <BattleScreen />;
  if (screen === 'climb') return <ClimbScreen />;
  return null;
}
