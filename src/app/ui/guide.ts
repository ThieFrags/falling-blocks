/** обучение: открыть нужный раздел и показать правила режима в первый раз */
import type { ModeKey } from '../../domain/types';
import { suspendGame } from '../../domain/mechanics/match/match';
import { load, save } from '../../domain/ports/saves';
import { game } from '../../domain/state/state';
import { openDialog, uiState } from './state';
import type { GuideSection } from './state';

const sectionOf = (mode: ModeKey): GuideSection => (mode === 'classic' ? 'basics' : mode);

// Правила режима игрок видит один раз. Помним и сами: без localStorage окно открывалось бы каждую партию.
const shown = new Set<GuideSection>();
const seen = () => [...shown, ...(load('guide-modes') ?? '').split(',').filter(Boolean)];

function remember(section: GuideSection) {
  if (section === 'basics') {
    save('guide', '1');
    return;
  }
  shown.add(section);
  save('guide-modes', [...new Set(seen())].join());
}

function openGuide(section: GuideSection, hasTabs = false) {
  suspendGame();
  uiState.guide = { section, page: 0, hasTabs };
  openDialog('guide');
  remember(section);
}

export const showBasics = () => openGuide('basics');

export function showModeGuideOnce(mode: ModeKey) {
  const section = sectionOf(mode);
  if (section !== 'basics' && !seen().includes(section)) openGuide(section);
}

// из меню видны разделы всех режимов, а в режиме только его правила
export function openHelp() {
  if (uiState.screen === 'menu') openGuide('basics', true);
  else openGuide(sectionOf(game.mode));
}
