/** кнопка настроек, само окно загружается отдельно */
import { useState } from 'react';
import { suspendGame } from '../../../domain/mechanics/match/match';
import { lazyPart } from '../common/lazy-part';
import { PixelIcon } from '../common/picture';
import { useGameState } from '../hooks/use-game-state';
import { openDialog, uiState } from '../state';
import type { SettingsTab } from './settings-dialog';

const SettingsDialog = lazyPart(() => import('./settings-dialog').then(m => m.SettingsDialog));

export function Settings() {
  const isOpen = useGameState(() => uiState.dialog === 'settings');
  const [tab, setTab] = useState<SettingsTab>('keys'); // вкладка помнится, пока открыта страница
  return isOpen && <SettingsDialog tab={tab} onTab={setTab} />;
}

export const SettingsButton = () => (
  <button
    className="icon-btn"
    id="open"
    type="button"
    aria-label="Настройки"
    title="Настройки"
    onClick={() => {
      suspendGame();
      openDialog('settings');
    }}
  >
    <PixelIcon name="gear" />
  </button>
);
