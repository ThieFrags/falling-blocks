/** доступ к игре из консоли и проверок, только в режиме разработки */
import { seededRandom, setRandomSource } from '../../domain/common/random';
import { sound } from '../../domain/ports/ports';
import { rhythmMode } from '../../domain/rules/rhythm';
import { judge } from '../../domain/mechanics/rhythm';
import { audio } from '../../infrastructure/audio/state';
import { fx } from '../canvas/field/fx';
import { graphics } from '../canvas/pixi/page-canvas';
import { loadParts } from '../ui/common/lazy-part';
import { loadLegends } from './legends';
import * as domainState from '../../domain/state/state';

const state = { ...domainState, audio, fx, graphics };

await Promise.all([loadParts(), loadLegends()]); // проверки ждут __game и после этого могут открыть любой экран

// __game.state.run.lives = 9 в консоли; __game.seed(7): дальше партия пойдёт одинаково при тех же нажатиях
// __game.onMark(): попадёт ли нажатие в ритм прямо сейчас; __game.renderSong(20, 120): песня в виде записи
window.__game = {
  state,
  seed: (n: number) => setRandomSource(seededRandom(n)),
  onMark: () =>
    state.rhythm.pos !== null && judge(state.rhythm.pos, sound.beatMs(), rhythmMode()).grade === 'perfect',
  renderSong: async (
    ...args: Parameters<typeof import('../../infrastructure/audio/song/song-band').renderSong>
  ) => (await import('../../infrastructure/audio/song/song-band')).renderSong(...args),
};
