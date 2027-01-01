/** всё, что собрано за забег: сплавы, редкие причмочки и трофеи первыми */
import type { FusionId, RelicId, UpgradeId } from '../../../domain/types';
import { keys } from '../../../domain/common/utils';
import { cardOf, RELICS, SOUVENIRS, TROPHIES, UPGRADES } from '../../../domain/content/cards';
import { FUSIONS } from '../../../domain/content/fusions';
import { run } from '../../../domain/state/state';
import { fusionWith } from '../../../domain/rules/fusions';
import { isUseful } from '../../../domain/rules/perks';
import { useGameState } from '../hooks/use-game-state';
import { InfoRow } from './info-row';
import { Picture } from './picture';
import type { Pictured } from './picture';

// сувенир проигран, и его причмочка ждёт, пока он вернётся
function asleepText(id: UpgradeId | RelicId) {
  const { souvenir } = cardOf(id);
  return souvenir && !isUseful(id) ? `Спит без сувенира «${SOUVENIRS[souvenir].name}»` : '';
}

// добавка и всё, что делают части: сами они из списка ушли. Уснувшая об этом скажет
const fusionText = (id: FusionId) =>
  [
    FUSIONS[id].text,
    ...FUSIONS[id].parts.map(part => `${RELICS[part].name}: ${asleepText(part) || RELICS[part].text}`),
  ].join('. ');

export function BuildList() {
  useGameState(() => JSON.stringify([run.relics, run.fusions, run.trophies, run.cards, run.souvenirs])); // списки меняются на месте
  return (
    <>
      {run.fusions.map(id => (
        <BuildItem key={id} item={FUSIONS[id]} kind="fusion" text={fusionText(id)} />
      ))}
      {run.relics
        .filter(id => !fusionWith(id))
        .map(id => (
          <BuildItem key={id} item={RELICS[id]} kind="relic" text={RELICS[id].text} asleep={asleepText(id)} />
        ))}
      {run.trophies.map(id => (
        <BuildItem key={id} item={TROPHIES[id]} kind="trophy" text={TROPHIES[id].text} />
      ))}
      {keys(run.cards).map(id => {
        const level = run.cards[id] ?? 0;
        return (
          <BuildItem
            key={id}
            item={UPGRADES[id]}
            text={UPGRADES[id].text(level)}
            level={level}
            asleep={asleepText(id)}
          />
        );
      })}
    </>
  );
}

interface BuildItemProps {
  item: Pictured & { name: string };
  kind?: 'fusion' | 'relic' | 'trophy';
  text: string;
  asleep?: string;
  level?: number;
}

const BuildItem = ({ item, kind, text, asleep = '', level = 1 }: BuildItemProps) => (
  <InfoRow
    className={['build-item', kind, asleep && 'asleep'].filter(Boolean).join(' ')}
    title={`${item.name}: ${asleep || text}`}
    picture={<Picture of={item} />}
    name={item.name}
    text={asleep || text}
  >
    {level > 1 && <i>{level}</i>}
  </InfoRow>
);
