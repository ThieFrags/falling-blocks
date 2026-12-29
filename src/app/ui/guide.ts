/** открыть обучение */
import { suspendGame } from '../../domain/mechanics/match/match';
import { save } from '../../domain/ports/saves';
import { openDialog, uiState } from './state';

export function openGuide() {
  suspendGame();
  uiState.guidePage = 0;
  openDialog('guide');
  save('guide', '1');
}
