/** приёмы Архитектора: что он строит и ломает, как выбирает место, как приём идёт в бою */
import type { Point } from '../../../types';
import { coin, randomInt, shuffle } from '../../../common/random';
import { clamp } from '../../../common/utils';
import {
  DEBRIS_FALL,
  DECK,
  SECTION,
  WAVE_DAMAGE,
  WORK_CYCLE,
  WORK_LOCKS,
  WORK_MS,
} from '../../../config/modes/legend-architect';
import { type Battle, after, emit } from '../../../arena/battle';
import { type ArenaField, blocksWhere } from '../../../arena/field';
import { rowDamage } from '../../../arena/mechanics/clear-rows';
import { type WaveEvent, runWaves } from '../../../arena/mechanics/collapse-waves';
import { copyField } from '../../../arena/mechanics/collapse-forecast';
import {
  addLedges,
  deckCells,
  removeLedges,
  slideLedges,
  widestPassage,
} from '../../../arena/mechanics/ledges';
import {
  type Section,
  canShiftSection,
  isInSection,
  meaningfulSections,
  shiftSection,
} from '../../../arena/mechanics/section-shift';
import { type PlannedWork, planWork } from '../../../arena/mechanics/work-plan';

export type Work =
  | { kind: 'scaffold'; cells: Point[] } // леса: опора вырастет здесь
  | { kind: 'bridge'; cells: Point[]; dx: number } // опора уедет вбок
  | { kind: 'demolish'; cells: Point[] } // опоры не станет
  | { kind: 'shift'; section: Section };
export type WorkKind = Work['kind'];

export type ArchitectEvent =
  | WaveEvent
  | { kind: 'drafted'; works: Work[] } // новый чертёж
  | { kind: 'windup'; work: Work }
  | { kind: 'worked'; work: Work; deck: Point[] }; // поле уже новое; deck: какой стала опора

export interface ArchitectBattle extends Battle<ArchitectEvent> {
  deck: Point[]; // опора на поле, она одна; пусто: её нет
  plan: PlannedWork<Work>[];
  cycle: number; // место в WORK_CYCLE
  isXray: boolean; // игрок смотрит, где всё окажется
}

// Изменить поле; возвращает, какой стала опора
export function applyWork(field: ArenaField, work: Work, deck: Point[]): Point[] {
  if (work.kind === 'scaffold') return addLedges(field, work.cells);
  if (work.kind === 'bridge') return slideLedges(field, work.cells, work.dx);
  if (work.kind === 'shift') {
    shiftSection(field, work.section);
    return deck;
  }
  removeLedges(field, work.cells);
  return [];
}

// ---------- выбор места ----------

// Леса растут от стены чуть выше постройки. null: места нет, или они закрыли бы путь вниз
export function pickScaffold(field: ArenaField): Work | null {
  for (const x of shuffle([0, field.width - DECK.widthCells])) {
    const tops = blocksWhere(field, (_, column) => column >= x && column < x + DECK.widthCells).map(b => b.y),
      top = Math.min(field.height, ...tops),
      gap = randomInt(DECK.gapRows.min, DECK.gapRows.max),
      row = clamp(top - 1 - gap, DECK.highestRow, DECK.lowestRow),
      cells = deckCells(x, row, DECK.widthCells);
    if (row < top && widestPassage(field, cells, row) >= DECK.passageCells)
      return { kind: 'scaffold', cells };
  }
  return null;
}

// Полоса, после сдвига которой что-то меняется. cells: леса, которые к тому времени уже построят
export function pickSection(field: ArenaField, cells: Point[] = []): Work | null {
  const later = copyField(field);
  addLedges(later, cells);
  const movable = Array.from({ length: field.height - SECTION.rows + 1 }, (_, top) => top)
    .flatMap(top => [-1, 1].map(side => ({ top, rows: SECTION.rows, dx: side * SECTION.shiftCells })))
    .filter(
      section =>
        section.top >= SECTION.freeTopRows &&
        canShiftSection(later, section) &&
        blocksWhere(field, (_, __, y) => isInSection(section, y)).length >= SECTION.fewestBlocks,
    );
  const sections = meaningfulSections(later, movable, SECTION.mostBuried);
  return sections.length ? { kind: 'shift', section: sections[randomInt(0, sections.length - 1)] } : null;
}

export const pickBridge = (deck: Point[]): Work | null =>
  deck.length ? { kind: 'bridge', cells: deck, dx: coin() ? DECK.slideCells : -DECK.slideCells } : null;

export const pickDemolish = (deck: Point[]): Work | null =>
  deck.length ? { kind: 'demolish', cells: deck } : null;

function pickWork({ field, deck }: ArchitectBattle, kind: WorkKind, drafted: Work[]): Work | null {
  if (kind === 'bridge') return pickBridge(deck);
  if (kind === 'demolish') return pickDemolish(deck);
  if (kind === 'scaffold') return deck.length ? null : pickScaffold(field);
  return pickSection(
    field,
    drafted.flatMap(work => (work.kind === 'scaffold' ? work.cells : [])),
  );
}

// Объявить следующий приём по кругу. Невозможный сейчас пропускаем; не вышло ничего, попробуем через ход
export function draftWorks(battle: ArchitectBattle) {
  const cycle = WORK_CYCLE[battle.phase],
    locks = WORK_LOCKS[battle.phase];
  for (let i = 0; i < cycle.length; i++) {
    const works: Work[] = [];
    for (const kind of cycle[battle.cycle++ % cycle.length]) {
      const work = pickWork(battle, kind, works);
      if (work) works.push(work);
    }
    if (!works.length) continue;
    announce(
      battle,
      works.map(work => planWork(work, locks[work.kind])),
    );
    return;
  }
}

export function announce(battle: ArchitectBattle, plan: PlannedWork<Work>[]) {
  battle.plan = plan;
  emit(battle, { kind: 'drafted', works: plan.map(({ work }) => work) });
}

// ---------- ход ----------

const fallMs = (step: number) =>
  Math.max(DEBRIS_FALL.fastestMs, DEBRIS_FALL.firstMs - step * DEBRIS_FALL.fasterMs);

export const waveDamage = (source: 'rows' | 'collapse') => (lines: number, wave: number) =>
  rowDamage(lines) *
  ((source === 'rows' ? WAVE_DAMAGE.ownTurn : WAVE_DAMAGE.collapse) + WAVE_DAMAGE.perWave * (wave - 1));

export const settleTurn = (battle: ArchitectBattle, source: 'rows' | 'collapse', done: () => void) =>
  runWaves(battle, { fallMs, damage: waveDamage(source), source, done });

// Приёмы по очереди: замах, сам приём, обломки и ряды, потом следующий
export function performWorks(battle: ArchitectBattle, [work, ...rest]: Work[]) {
  if (!work) return;
  const ms = WORK_MS[work.kind];
  emit(battle, { kind: 'windup', work });
  after(battle, ms.windup, () => {
    battle.deck = applyWork(battle.field, work, battle.deck);
    emit(battle, { kind: 'worked', work, deck: battle.deck });
    after(battle, ms.act, () => settleTurn(battle, 'collapse', () => performWorks(battle, rest)));
  });
}
