/** договор картинки легендарного босса */
import type { AnyBattle } from '../../../domain/arena/battle';
import type { Motions } from './motion';
import type { Brush } from '../pixi/brush';

// Рисуем на холсте size логических точек; стенд растягивает его под экран
export interface LegendView<B extends AnyBattle = AnyBattle> {
  size: { width: number; height: number };
  board: { x: number; y: number; cell: number }; // где на холсте угол поля и какая клетка
  accent: string; // цвет вкладки и цифр урона
  // своя анимация босса; из этого списка стенд делает кнопки на вкладке «Облик»
  moves: LegendMove[];
  createScene: () => LegendScenery<B>;
}

export interface LegendMove {
  id: string;
  name: string;
  phases?: number[]; // в каких фазах бывает; нет поля: в любой
}

// Картинка одного боя. Логику только читает
export interface LegendScenery<B extends AnyBattle = AnyBattle> {
  motions: Motions;
  react: (battle: B, event: B['events'][number]) => void; // событие логики: начать анимацию
  play: (battle: B, id: string) => void; // показать move без игры: на примерных местах поля
  tick?: (battle: B, dt: number) => void; // частицы и плавные следования; motions стенд двигает сам
  draw: (c: Brush, battle: B) => void; // холст уже очищен
}
