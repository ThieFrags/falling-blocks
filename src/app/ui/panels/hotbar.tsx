/** панель предметов: крафт за ресурсы или заряды в БОСС РАШ */
import type { ReactNode } from 'react';
import type { Action, Resource, ToolKey } from '../../../domain/types';
import { keys, plural } from '../../../domain/common/utils';
import { TOOLS } from '../../../domain/config/shared/tool-prices';
import { ITEMS } from '../../../domain/content/recipes';
import { boss, cat, legend, tools } from '../../../domain/state/state';
import { hasHotbar, isBossRush } from '../../../domain/rules/mode';
import { chargeCount, hasCat, toolCost, toolKeys } from '../../../domain/rules/perks';
import { feedCat } from '../../../domain/mechanics/field/cat';
import { applyLegendTool, feedLegendCat } from '../../../domain/mechanics/legends/souvenirs';
import { canAfford } from '../../../domain/mechanics/tools/stock';
import { applyTool } from '../../../domain/mechanics/tools/tools';
import { dropFocus } from '../../common/dom';
import { IngredientIcon, PixelIcon } from '../common/picture';
import { useGameState } from '../hooks/use-game-state';
import { capOf } from '../legends/arena-codes';

export function Hotbar() {
  const visible = useGameState(hasHotbar);
  const rush = useGameState(isBossRush);
  const count = useGameState(() => toolKeys().length + (isBossRush() || hasCat() ? 1 : 0));
  if (!visible) return null;
  return (
    <div className="hotbar" role="group" aria-label={rush ? 'Сувениры' : 'Крафт'}>
      {!rush && (
        <div id="res">
          {keys(tools.stock).map(resource => (
            <Stock key={resource} resource={resource} />
          ))}
        </div>
      )}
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
  const name = useGameState(() => capOf(action));
  return <kbd>{name}</kbd>;
}

function spendTool(tool: ToolKey, at?: number) {
  if (legend.battle) applyLegendTool(tool);
  else applyTool(tool, false, at);
}

function ToolSlot({ tool }: { tool: ToolKey }) {
  const { name, pic, color, cost } = TOOLS[tool];
  const isAvailable = useGameState(
    () => toolKeys().includes(tool) && !(tool === 'pick' && legend.logic?.souvenirs.hasOwnPickaxe),
  );
  const isAffordable = useGameState(() => canAfford(tool));
  const charges = useGameState(() => (isBossRush() ? chargeCount(tool) : null));
  const isFree = useGameState(() => !keys(toolCost(tool)).length);
  const offFor = useGameState(() => Math.ceil((boss.shorted[tool] ?? 0) / 1000)); // отключил Вольт
  const about = useGameState(() =>
    isBossRush()
      ? name + ', ' + plural(chargeCount(tool), 'заряд', 'заряда', 'зарядов')
      : name + ': ' + describeCost(tool),
  );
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
        spendTool(tool, e.timeStamp);
      }}
      onClick={e => {
        if (e.detail === 0) spendTool(tool); // нажали с клавиатуры
      }}
    >
      <KeyCap action={tool} />
      <PixelIcon name={pic} color={color} />
      {offFor > 0 && <b className="shorted">⚡ {offFor}</b>}
      <SlotText name={name}>
        {charges !== null ? (
          <Charge count={charges} />
        ) : (
          keys(cost).map(resource => <Need key={resource} tool={tool} resource={resource} />)
        )}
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

const Charge = ({ count }: { count: number }) => (
  <span className={count ? 'need enough' : 'need'}>
    <b>×{count}</b>
  </span>
);

function CatSlot() {
  const rush = useGameState(isBossRush);
  const isShown = useGameState(() => isBossRush() || hasCat());
  const charges = useGameState(() => chargeCount('cat'));
  const fish = useGameState(() => cat.fish);
  return (
    <button
      className="tool-slot"
      id="tool-fish"
      type="button"
      hidden={!isShown}
      disabled={rush ? !charges : !fish}
      aria-label={rush ? 'Кот, ' + plural(charges, 'заряд', 'заряда', 'зарядов') : undefined}
      onClick={() => {
        (legend.battle ? feedLegendCat : feedCat)();
        dropFocus();
      }}
    >
      <KeyCap action="fish" />
      <PixelIcon name="cat" />
      <SlotText name="Кот">
        {rush ? (
          <Charge count={charges} />
        ) : (
          <span className="need enough">
            <PixelIcon name="fish" />
            <b id="fishCount">{fish}</b>
          </span>
        )}
      </SlotText>
    </button>
  );
}
