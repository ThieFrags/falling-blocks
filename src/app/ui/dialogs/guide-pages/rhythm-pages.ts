/** правила «Ритмики» */
import { COMBO_LAYERS, RHYTHM_MODES } from '../../../../domain/config/modes/rhythm-timing';
import { art } from './page';
import type { GuidePage } from './page';

// «8, 16 и 32»
const LAYERS = new Intl.ListFormat('ru').format(COMBO_LAYERS.map(String));

export const RHYTHM_PAGES: GuidePage[] = [
  {
    title: 'Играй в такт',
    draw(c) {
      const { say } = art(c);
      c.fillStyle = '#0c1020';
      c.fillRect(20, 38, 240, 26);
      c.fillStyle = '#ffd166';
      c.fillRect(120, 38, 40, 26);
      c.fillStyle = '#fff';
      for (const x of [70, 210]) {
        c.beginPath();
        c.arc(x, 51, 8, 0, 7);
        c.fill();
      }
      say('→', 95, 51, 16);
      say('←', 185, 51, 16);
      say('♪', 140, 18, 24, '#ffd166');
      say('жми, когда сошлись', 140, 85, 13, '#8b93b8');
    },
    text: () => [
      'Метки летят к центру. Нажимай клавиши, когда метка в подсвеченной зоне.',
      'Мягкий режим: жми на любую метку. После трёх промахов подряд фигура падает.',
      `Хардкор: только большие метки, промах роняет фигуру сразу. Зато очки за попадания ×${RHYTHM_MODES.hard.score}.`,
      `«Точно» даёт вдвое больше очков, чем «Хорошо». С комбо ${LAYERS} в песню вступают новые инструменты.`,
      'Жмёшь в такт, а пишет «Мимо»? Настройки, «Звук», «Настроить на слух».',
    ],
  },
];
