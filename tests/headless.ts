// Правила без браузера: вместо сцены, звука, хранилища и часов заглушки, а события никто не слушает.
import { vi } from 'vitest';
import { connectPorts } from '../src/domain/ports/ports';
import { setHooks } from '../src/domain/engine/hooks';
import { mechanics } from '../src/domain/mechanics/match/hooks';

connectPorts({
  stage: { play: vi.fn(), isBlocking: vi.fn(() => false), clear: vi.fn() },
  sound: {
    unlock: vi.fn(),
    setTrack: vi.fn(),
    loadSong: vi.fn(),
    startSong: vi.fn(),
    stopSong: vi.fn(),
    updateSong: vi.fn(),
    songPosition: vi.fn(() => null),
    beatMs: vi.fn(() => 625),
  },
  storage: { load: vi.fn(() => null), save: vi.fn() },
  clock: { now: () => performance.now() },
});
setHooks(mechanics);
