/** приём для вкладки «Облик»: настоящая логика на копии боя, поэтому показ не расходится с игрой */
import { PIECE } from '../../../../domain/config/shared/piece-shapes';
import { drainEvents } from '../../../../domain/arena/battle';
import { place } from '../../../../domain/arena/flight';
import { launch } from '../../../../domain/arena/flight';
import { createBattle, jumpToPhase } from '../../../../domain/arena/legend';
import { copyField } from '../../../../domain/arena/mechanics/collapse-forecast';
import { settleWaves } from '../../../../domain/arena/mechanics/collapse-waves';
import { removeLedges } from '../../../../domain/arena/mechanics/ledges';
import { planWork } from '../../../../domain/arena/mechanics/work-plan';
import { architect } from '../../../../domain/mechanics/legends/architect/architect';
import {
  type ArchitectBattle,
  type Work,
  announce,
  performWorks,
  pickBridge,
  pickDemolish,
  pickScaffold,
  pickSection,
} from '../../../../domain/mechanics/legends/architect/architect-works';

const copyBattle = (battle: ArchitectBattle): ArchitectBattle => ({
  ...battle,
  field: copyField(battle.field),
  flyer: null,
  hp: battle.maxHp, // урон на показе не считается
  events: [],
  steps: [],
  isXray: false,
});

// ровное место: опоры нет, обломков в воздухе тоже
function withoutDeck(battle: ArchitectBattle) {
  removeLedges(battle.field, battle.deck);
  Object.assign(battle, { deck: [], plan: [] });
  settleWaves(battle.field);
  return battle;
}

function collapsing(phase: number) {
  const battle = createBattle(architect);
  if (phase) jumpToPhase(architect, battle, phase);
  architect.scenes.find(scene => scene.id === 'waves')!.set(battle);
  Object.assign(battle, { steps: [], hp: battle.maxHp });
  const { field } = battle;
  place(field, { ...launch(field, PIECE.O, '#f8c734', battle.queue.made++, 'down'), x: 1, y: 13 });
  return battle;
}

const plannedWork = (battle: ArchitectBattle, kind: Work['kind']) =>
  battle.plan.find(item => item.work.kind === kind)?.work;

// null: у этой анимации нет хода, её рисует сама картинка
export function startDemo(shown: ArchitectBattle, id: string): ArchitectBattle | null {
  const copy = copyBattle(shown);
  const perform = (battle: ArchitectBattle, work: Work | null | undefined) => {
    drainEvents(battle);
    battle.plan = [];
    if (work) performWorks(battle, [work]);
    return battle;
  };
  if (id === 'draft') {
    announce(copy, copy.plan);
    return copy;
  }
  if (id === 'scaffold') return perform(withoutDeck(copy), pickScaffold(copy.field));
  if (id === 'bridge') return perform(copy, plannedWork(copy, 'bridge') ?? pickBridge(copy.deck));
  if (id === 'demolish') return perform(copy, pickDemolish(copy.deck));
  if (id === 'shift') return perform(copy, plannedWork(copy, 'shift') ?? pickSection(copy.field));
  if (id === 'collapse') {
    const battle = collapsing(copy.phase);
    return perform(battle, pickDemolish(battle.deck));
  }
  if (id !== 'xray') return null;
  copy.plan = copy.plan.map(({ work }) => planWork(work, 1));
  copy.isXray = true;
  return copy;
}
