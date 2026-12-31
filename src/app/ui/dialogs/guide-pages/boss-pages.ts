/** правила «Битвы с боссом» */
import { percent, secondsShort } from '../../../../domain/common/utils';
import { BOSS_JUNK } from '../../../../domain/config/modes/boss-fight';
import { SECOND_PHASE_HEALTH_SHARE } from '../../../../domain/config/modes/boss-phases';
import { COLORS } from '../../../../domain/config/shared/piece-shapes';
import { BOSS_ORDER } from '../../../../domain/content/bosses';
import { drawParryMark } from '../../../canvas/field/throws';
import { drawSpin } from '../../../canvas/items/voxels';
import { drawBossSprite } from '../../../canvas/sprites/boss-sprites';
import { el } from '../../../common/dom';
import { art } from './page';
import type { GuidePage } from './page';

export const BOSS_PAGES: GuidePage[] = [
  {
    title: 'Битва с боссом',
    draw(c) {
      const { many, say } = art(c);
      many(
        [
          [8, 3],
          [9, 3],
          [10, 3],
          [9, 2],
        ],
        COLORS[2],
      );
      const sprite = el('canvas');
      drawBossSprite(sprite, 'clown', 900);
      c.imageSmoothingEnabled = false;
      c.drawImage(sprite, 8, 2, 106, 95);
      drawSpin(c, 'cake', 190, 26, 50, 0.12);
      say('↑', 236, 50, 30, '#ffd166');
    },
    text: () => [
      'Босса бьют собранные ряды, цветные взрывы, комбо и T-spin.',
      'На его здоровье засечки. Дошло до засечки: он пару секунд готовится, а потом вешает пакость.',
      `Снизу всё время лезет мусор. Держишь фигуру дольше ${secondsShort(BOSS_JUNK.stallMs)} секунд, и он лезет вдвое быстрее.`,
      `На ${percent(SECOND_PHASE_HEALTH_SHARE)}% здоровья начинается вторая фаза: у поля появляется новое правило.`,
      'Что умеет каждый босс, написано в «Бестиарии»: он в меню и на паузе.',
    ],
  },
  {
    title: 'Как отбивать предметы',
    draw(c) {
      const { many, say } = art(c);
      // слева, по центру, справа: куда смотрит стрелка и где должна быть фигура
      const marks: [x: number, side: number, cells: number[][]][] = [
        [
          40,
          -1,
          [
            [3, 1],
            [3, 2],
            [3, 3],
            [2, 3],
          ],
        ],
        [
          140,
          0,
          [
            [5, 3],
            [6, 3],
            [7, 3],
            [8, 3],
          ],
        ],
        [
          240,
          1,
          [
            [10, 1],
            [10, 2],
            [10, 3],
            [11, 3],
          ],
        ],
      ];
      for (const [x, side, cells] of marks) {
        many(cells, COLORS[2]);
        drawSpin(c, 'ball', x, 42, 34, 0.1);
        drawParryMark(c, x, 42, side, 15);
        say(['влево', 'любой', 'вправо'][side + 1], x, 91, 12);
      }
    },
    text: () => [
      'Изредка босс кидает предмет, красный столбец показывает куда. Поставь фигуру вплотную к предмету, и он улетит обратно.',
      'Стрелка над предметом показывает, где босс. Стрелка влево: фигура должна быть справа от предмета. Стрелка вправо: слева.',
      'Стрелка вверх: отбивай любой стороной.',
      'Отбивать можно только ниже пунктирной черты.',
      'Отбил не в ту сторону: поле цело, но босс урона не получит.',
    ],
  },
  {
    title: 'БОСС РАШ и легендарные',
    text: () => [
      `БОСС РАШ: все ${BOSS_ORDER.length} боссов подряд, а жизнь одна. За каждую пару побед дают по заряду каждого сувенира, заряды копятся.`,
      'Нижний ряд на экране битвы это легендарные боссы. У каждого своё правило поля, оно и особые клавиши написаны справа от него.',
      'Фигуры там прилетают с разных краёв, и стрелки означают стороны: по полёту ускоряют, навстречу поворачивают.',
      'Засечки на здоровье легендарного показывают, когда правило поля станет другим.',
      'Заставку пропускает пробел.',
    ],
  },
];
