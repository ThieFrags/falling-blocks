/** верхняя строка: пак, патчноут, пауза, обучение, настройки */
import { PACKS } from '../../../domain/content/packs';
import { game } from '../../../domain/state/state';
import { togglePause } from '../../../domain/mechanics/match/match';
import { dropFocus } from '../../common/dom';
import { PixelIcon } from '../common/picture';
import { GuideButton } from '../dialogs/guide';
import { PatchButton } from '../dialogs/patch-notes';
import { SettingsButton } from '../dialogs/settings';
import { useGameState } from '../hooks/use-game-state';
import { uiState } from '../state';

export function TopBar() {
  const pack = useGameState(() => PACKS[game.pack].name);
  const isPlaying = useGameState(() => uiState.screen === 'game');
  return (
    <header className="topbar" data-shake>
      <span id="packName">{pack}</span>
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
