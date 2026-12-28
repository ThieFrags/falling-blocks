import { createGame } from './app/composition/create-game';

createGame();
if (import.meta.env.DEV) import('./app/composition/dev-tools');
