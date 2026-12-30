/** нижняя панель крафта: ресурсы, предметы и, в забеге, кот с рыбой */
import type { ReactNode } from 'react';
import type { Action, Resource, ToolKey } from '../../../domain/types';
import { keys } from '../../../domain/common/utils';
import { TOOLS } from '../../../domain/config/shared/tool-prices';
import { ITEMS } from '../../../domain/content/recipes';
import { boss, cat, settings, tools } from '../../../domain/state/state';
import { isPure } from '../../../domain/rules/mode';
import { hasCat, toolCost, toolKeys } from '../../../domain/rules/perks';
import { feedCat } from '../../../domain/mechanics/field/cat';
import { canAfford } from '../../../domain/mechanics/tools/stock';
import { applyTool } from '../../../domain/mechanics/tools/tools';
import { dropFocus } from '../../common/dom';
import { IngredientIcon, PixelIcon } from '../common/picture';
import { useGameState } from '../hooks/use-game-state';
import { keyName } from '../key-names';

export function Hotbar() {
  const isHidden = useGameState(isPure);
  const count = useGameState(() => toolKeys().length + (hasCat() ? 1 : 0));
  if (isHidden) return null;
  return (
    <div className="hotbar" role="group" aria-label="Крафт">
      <div id="res">
        {keys(tools.stock).map(resource => (
          <Stock key={resource} resource={resource} />
        ))}
      </div>
      <div id="tools" data-count={count}>
        {keys(TOOLS).map(tool => (
          <ToolSlot key={tool} tool={tool} />
        ))}
        <CatSlot />
      </div>
    </div>
  );
}

function Stock({ resource }: { resource: Resource }) {
  const count = useGameState(() => tools.stock[resource]);
  return (
    <div className="stock" id={`res-${resource}`} title={ITEMS[resource][0]}>
      <IngredientIcon of={resource} />
      <b>{count}</b>
    </div>
  );
}

function KeyCap({ action }: { action: Action }) {
  const name = useGameState(() => keyName(settings.binds[action][0] ?? ''));
  return <kbd>{name}</kbd>;
}

function ToolSlot({ tool }: { tool: ToolKey }) {
  const { name, pic, color, cost } = TOOLS[tool];
  const isAvailable = useGameState(() => toolKeys().includes(tool));
  const isAffordable = useGameState(() => canAfford(tool));
  const isFree = useGameState(() => !keys(toolCost(tool)).length);
  const offFor = useGameState(() => Math.ceil((boss.shorted[tool] ?? 0) / 1000)); // отключил Вольт
  const about = useGameState(() => `${name}: ${describeCost(tool)}`);
  return (
    <button
      className={isFree ? 'tool-slot free' : 'tool-slot'}
      data-shorted={offFor > 0 || undefined}
      id={`tool-${tool}`}
      type="button"
      aria-label={about}
      hidden={!isAvailable}
      disabled={!isAffordable || offFor > 0}
      // судим по нажатию, а не по отпусканию: в ритме это важно
      onPointerDown={e => {
        e.preventDefault();
        applyTool(tool, false, e.timeStamp);
      }}
      onClick={e => {
        if (e.detail === 0) applyTool(tool); // нажали с клавиатуры
      }}
    >
      <KeyCap action={tool} />
      <PixelIcon name={pic} color={color} />
      {offFor > 0 && <b className="shorted">⚡ {offFor}</b>}
      <SlotText name={name}>
        {keys(cost).map(resource => (
          <Need key={resource} tool={tool} resource={resource} />
        ))}
      </SlotText>
    </button>
  );
}

const describeCost = (tool: ToolKey) => {
  const cost = toolCost(tool);
  return (
    keys(cost)
      .map(resource => `${ITEMS[resource][0]} ${cost[resource]}`)
      .join(', ') || 'бесплатно'
  );
};

const SlotText = ({ name, children }: { name: string; children: ReactNode }) => (
  <span className="tool-text">
    <strong>{name}</strong>
    <span className="cost">{children}</span>
  </span>
);

function Need({ tool, resource }: { tool: ToolKey; resource: Resource }) {
  const need = useGameState(() => toolCost(tool)[resource] ?? 0);
  const have = useGameState(() => tools.stock[resource]);
  return (
    <span className={have >= need ? 'need enough' : 'need'}>
      <IngredientIcon of={resource} />
      <b>
        {Math.min(have, need)}/{need}
      </b>
    </span>
  );
}

// кот: рыба вместо ресурсов
function CatSlot() {
  const isShown = useGameState(hasCat);
  const fish = useGameState(() => cat.fish);
  return (
    <button
      className="tool-slot"
      id="tool-fish"
      type="button"
      hidden={!isShown}
      disabled={!fish}
      onClick={() => {
        feedCat();
        dropFocus();
      }}
    >
      <KeyCap action="fish" />
      <PixelIcon name="cat" />
      <SlotText name="Кот">
        <span className="need enough">
          <PixelIcon name="fish" />
          <b id="fishCount">{fish}</b>
        </span>
      </SlotText>
    </button>
  );
}
