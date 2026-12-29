/** обучение: открыть и листать */
import { clamp } from '../../domain/common/utils';
import { suspendGame } from '../../domain/mechanics/match/match';
import { save } from '../../domain/ports/saves';
import { GUIDE } from './dialogs/guide-pages';
import { notifyUi } from './hooks/use-game-state';
import { openDialog, uiState } from './state';

export function openGuide() {
  suspendGame();
  uiState.guidePage = 0;
  openDialog('guide');
  save('guide', '1');
}

export function goToGuidePage(page: number) {
  uiState.guidePage = clamp(page, 0, GUIDE.length - 1);
  notifyUi();
}

export const turnGuide = (step: number) => goToGuidePage(uiState.guidePage + step);
