// Правила без браузера: всё, что рисует, звучит и трогает страницу, заменено заглушками.
// После этапа 3 здесь останутся только заглушки портов.
import { vi } from 'vitest';

vi.mock('../src/ui/achievements');
vi.mock('../src/ui/beat-bar');
vi.mock('../src/ui/boss-panel');
vi.mock('../src/ui/choice-screen');
vi.mock('../src/ui/hotbar');
vi.mock('../src/ui/messages');
vi.mock('../src/ui/quiz-panel');
vi.mock('../src/ui/run-panel');
vi.mock('../src/ui/screens');
vi.mock('../src/ui/settings');
vi.mock('../src/ui/theme');
vi.mock('../src/render/board');
vi.mock('../src/fx/particles');
vi.mock('../src/fx/shows');
vi.mock('../src/fx/show-boss');
vi.mock('../src/fx/show-dynamite');
vi.mock('../src/fx/show-laser');
vi.mock('../src/fx/show-pickaxe');
vi.mock('../src/fx/show-rainbow');
vi.mock('../src/fx/show-run');
vi.mock('../src/fx/show-tsunami');
vi.mock('../src/audio/boss-tracks');
vi.mock('../src/audio/effects');
vi.mock('../src/audio/song-player');
vi.mock('../src/audio/synth');
vi.mock('../src/audio/tracks');
