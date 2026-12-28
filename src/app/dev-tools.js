/** доступ к игре из консоли и проверок, только в режиме разработки */
import * as state from '../core/state';
import { seededRandom, setRandomSource } from '../core/random';

// __game.state.run.lives = 9 в консоли; __game.seed(7): дальше партия пойдёт одинаково при тех же нажатиях
window.__game = { state, seed: n => setRandomSource(seededRandom(n)) };
