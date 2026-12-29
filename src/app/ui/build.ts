/** что собрано за забег: для панелей и экрана выбора */
import { keys } from '../../domain/common/utils';
import { RELICS, TROPHIES, UPGRADES } from '../../domain/content/cards';
import { run } from '../../domain/state/state';
import type { Pictured } from './common/picture';

export interface BuildItem {
  id: string;
  item: Pictured & { name: string };
  kind: 'relic' | 'trophy' | '';
  text: string;
  level: number;
}

// реликвии и трофеи первыми
export const collectBuild = (): BuildItem[] => [
  ...run.relics.map(id => ({ id, item: RELICS[id], kind: 'relic' as const, text: RELICS[id].text, level: 1 })),
  ...run.trophies.map(id => ({
    id,
    item: TROPHIES[id],
    kind: 'trophy' as const,
    text: TROPHIES[id].text,
    level: 1,
  })),
  ...keys(run.cards).map(id => {
    const level = run.cards[id] ?? 0;
    return { id, item: UPGRADES[id], kind: '' as const, text: UPGRADES[id].text(level), level };
  }),
];
