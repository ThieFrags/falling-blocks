/** сплавы: рецепты из двух редких причмочек */
import type { Fusion } from '../types';
import { decimal } from '../common/utils';
import { FUSIONS_POWER } from '../config/modes/rogue-upgrades';

// Обе части продолжают работать внутри и занимают одно место на двоих, text рассказывает про добавку.
// Одна причмочка бывает только в одном рецепте: иначе непонятно, с чем она сольётся
const fusions = {
  paintBomb: {
    name: 'Краскобомба',
    icon: 'paintbomb',
    parts: ['shrapnel', 'spread'],
    text: 'Динамит бьёт босса ещё и за все блоки тех цветов, которые задел. Сами блоки остаются',
  },
  express: {
    name: 'Палочный экспресс',
    icon: 'express',
    parts: ['stick', 'runup'],
    text: 'Каждая палка прибавляет 1 к комбо, даже если ничего не собрала',
  },
  neon: {
    name: 'Неон',
    icon: 'neon',
    parts: ['palette', 'twins'],
    text: `Радуга бьёт босса в ${decimal(FUSIONS_POWER.neon.damage)} раза сильнее`,
  },
  lastDrop: {
    name: 'Последняя капля',
    icon: 'lastdrop',
    parts: ['berserk', 'breath'],
    text: 'Потерял сердце: шкала ярости сразу полная',
  },
  smith: {
    name: 'Кот-кузнец',
    icon: 'smithcat',
    parts: ['gourmet', 'forge'],
    text: 'Каждый бесплатный предмет крафта приносит рыбу',
  },
} satisfies Record<string, Fusion>;
export const FUSIONS: Record<keyof typeof fusions, Fusion> = fusions;
