/** всё, что собрано за забег: реликвии и трофеи первыми */
import { keys } from '../../../domain/common/utils';
import { RELICS, TROPHIES, UPGRADES } from '../../../domain/content/cards';
import { run } from '../../../domain/state/state';
import { useGameState } from '../hooks/use-game-state';
import { InfoRow } from './info-row';
import { Picture } from './picture';
import type { Pictured } from './picture';

export function BuildList() {
  useGameState(() => JSON.stringify([run.relics, run.trophies, run.cards])); // списки меняются на месте
  return (
    <>
      {run.relics.map(id => (
        <BuildItem key={id} item={RELICS[id]} kind="relic" text={RELICS[id].text} />
      ))}
      {run.trophies.map(id => (
        <BuildItem key={id} item={TROPHIES[id]} kind="trophy" text={TROPHIES[id].text} />
      ))}
      {keys(run.cards).map(id => {
        const level = run.cards[id] ?? 0;
        return <BuildItem key={id} item={UPGRADES[id]} text={UPGRADES[id].text(level)} level={level} />;
      })}
    </>
  );
}

interface BuildItemProps {
  item: Pictured & { name: string };
  kind?: 'relic' | 'trophy';
  text: string;
  level?: number;
}

const BuildItem = ({ item, kind, text, level = 1 }: BuildItemProps) => (
  <InfoRow
    className={kind ? `build-item ${kind}` : 'build-item'}
    title={`${item.name}: ${text}`}
    picture={<Picture of={item} />}
    name={item.name}
    text={text}
  >
    {level > 1 && <i>{level}</i>}
  </InfoRow>
);
