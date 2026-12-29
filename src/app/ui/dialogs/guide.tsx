/** кнопка обучения, само окно загружается отдельно */
import { PixelIcon } from '../common/picture';
import { lazyPart } from '../common/lazy-part';
import { openGuide } from '../guide';
import { useGameState } from '../hooks/use-game-state';
import { uiState } from '../state';

const GuideDialog = lazyPart(() => import('./guide-dialog').then(m => m.GuideDialog));

export function Guide() {
  const isOpen = useGameState(() => uiState.dialog === 'guide');
  return isOpen && <GuideDialog />;
}

export const GuideButton = () => (
  <button
    className="icon-btn"
    id="help"
    type="button"
    aria-label="Обучение"
    title="Обучение"
    onClick={openGuide}
  >
    <PixelIcon name="question" />
  </button>
);
