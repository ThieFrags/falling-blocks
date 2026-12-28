import { boot } from './app/boot';

boot();
if (import.meta.env.DEV) import('./app/dev-tools');
