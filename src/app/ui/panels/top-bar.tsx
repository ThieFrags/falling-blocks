/** верхняя строка: режим и тема, патчноут, пауза, обучение, настройки */
import { matchTitle } from '../../../domain/rules/mode';
import { togglePause } from '../../../domain/mechanics/match/match';
import { dropFocus } from '../../common/dom';
import { PixelIcon } from '../common/picture';
import { GuideButton } from '../dialogs/guide';
import { PatchButton } from '../dialogs/patch-notes';
import { SettingsButton } from '../dialogs/settings';
import { useGameState } from '../hooks/use-game-state';
import { uiState } from '../state';

export function TopBar() {
  const title = useGameState(matchTitle);
  const isPlaying = useGameState(() => ['game', 'legend'].includes(uiState.screen ?? ''));
  return (
    <header className="topbar" data-shake>
      <span id="matchTitle">{title}</span>
      <PatchButton />
      <nav>
        {isPlaying && <PauseButton />}
        <GuideButton />
        <SettingsButton />
      </nav>
    </header>
  );
}

const PauseButton = () => (
  <button
    className="icon-btn"
    id="pause"
    type="button"
    aria-label="Пауза"
    title="Пауза"
    onClick={() => {
      togglePause();
      dropFocus();
    }}
  >
    <PixelIcon name="pause" />
  </button>
);
