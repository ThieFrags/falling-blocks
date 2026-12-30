/** легендарные боссы грузятся отдельно от меню: их код и картинки тяжелее всей остальной игры */
import { legend } from '../../domain/state/state';

const RETRY_MS = 1500; // нет сети: пробуем снова, но не каждый кадр

let loop: typeof import('./legend-loop') | null = null;
let loading: Promise<void> | null = null;

// не вышло: в следующий раз пробуем заново
export function loadLegends() {
  loading ??= import('./legend-loop').then(
    module => void (loop = module),
    () => void setTimeout(() => (loading = null), RETRY_MS),
  );
  return loading;
}

export function tickLegends(dt: number) {
  loop?.tickLegends(dt);
  if (!loop && legend.key) void loadLegends();
}
