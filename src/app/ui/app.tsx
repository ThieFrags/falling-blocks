/** интерфейс на React */
import { Achievements } from './dialogs/achievements';
import { PatchNotes } from './dialogs/patch-notes';
import { AchievementToasts } from './panels/achievement-toasts';

// Экраны и панели пока в index.html. Кнопки для них React ставит в свои места там же (.react-slot).
export const App = () => (
  <>
    <PatchNotes />
    <Achievements />
    <AchievementToasts />
  </>
);
