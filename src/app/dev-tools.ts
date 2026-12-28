/** доступ к игре из консоли и проверок, только в режиме разработки */
import { seededRandom, setRandomSource } from '../core/random';
import { rhythmMode } from '../rules/rhythm';
import { judge } from '../features/rhythm';
import { beatMs } from '../audio/song-player';
import * as state from '../core/state';

// __game.state.run.lives = 9 в консоли; __game.seed(7): дальше партия пойдёт одинаково при тех же нажатиях
// __game.onMark(): попадёт ли нажатие в ритм прямо сейчас; __game.renderSong(20, 120): песня в виде записи
window.__game = {
  state,
  seed: (n: number) => setRandomSource(seededRandom(n)),
  onMark: () =>
    state.rhythm.pos !== null && judge(state.rhythm.pos, beatMs(), rhythmMode()).grade === 'perfect',
  renderSong: async (...args: Parameters<typeof import('../audio/song-band').renderSong>) =>
    (await import('../audio/song-band')).renderSong(...args),
};
