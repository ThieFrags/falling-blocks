/** интерфейс на React */
import { createPortal } from 'react-dom';
import { $ } from '../common/dom';
import { Achievements } from './dialogs/achievements';
import { Guide } from './dialogs/guide';
import { PatchNotes } from './dialogs/patch-notes';
import { Settings } from './dialogs/settings';
import { useGameState } from './hooks/use-game-state';
import { AchievementToasts } from './panels/achievement-toasts';
import { BattleScreen } from './screens/battle';
import { ChoiceScreen } from './screens/choice';
import { ClimbScreen } from './screens/climb';
import { MenuScreen } from './screens/menu';
import { uiState } from './state';

// Поле и панели вокруг него пока в index.html. Остальное React ставит в свои места там же (.react-slot).
export const App = () => (
  <>
    {createPortal(<Screen />, $('screenSlot'))}
    <ChoiceScreen />
    <PatchNotes />
    <Achievements />
    <Guide />
    <Settings />
    <AchievementToasts />
  </>
);

// экран есть на странице, только пока открыт: при новом открытии он сам перечитает рекорды
function Screen() {
  const screen = useGameState(() => uiState.screen);
  if (screen === 'menu') return <MenuScreen />;
  if (screen === 'boss') return <BattleScreen />;
  if (screen === 'climb') return <ClimbScreen />;
  return null;
}
