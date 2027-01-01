/** крафт редких причмочек: карточка сплава, сборка и подсказки */
import type { ChoiceOption, FusionId, RelicId } from '../../types';
import { shuffle } from '../../common/random';
import { RELICS } from '../../content/cards';
import { FUSIONS } from '../../content/fusions';
import { emit } from '../../events/events';
import { save } from '../../ports/saves';
import { progress, run } from '../../state/state';
import { partnerOf, readyFusions } from '../../rules/fusions';

export const fusionCard = (id: FusionId) => {
  const { name, icon, text, parts } = FUSIONS[id];
  return {
    name,
    icon,
    text,
    kind: 'две в одной',
    note: `Внутри: ${parts.map(part => RELICS[part].name).join(' и ')}`,
    rare: true,
    isFusion: true,
  };
};

// Сплав вместо новой редкой: это и есть его цена
export const fusionOptions = (next: () => void): ChoiceOption[] =>
  shuffle(readyFusions())
    .slice(0, 1)
    .map(id => ({
      ...fusionCard(id),
      pick() {
        fuse(id);
        next();
      },
    }));

export function fuse(id: FusionId) {
  run.fusions.push(id);
  emit('bonus', `Сплав готов: ${FUSIONS[id].name}`);
  if (progress.fusions.includes(id)) return;
  progress.fusions.push(id);
  save('fusions', JSON.stringify(progress.fusions));
}

// выбросить сплав можно только целиком
export function dropFusion(id: FusionId) {
  run.fusions = run.fusions.filter(key => key !== id);
  run.relics = run.relics.filter(part => !FUSIONS[id].parts.includes(part));
}

export function partnerNote(id: RelicId) {
  const partner = partnerOf(id);
  return partner && `Сольётся с причмочкой «${RELICS[partner].name}»`;
}
