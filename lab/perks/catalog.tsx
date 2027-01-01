/** Поиск по игровым карточкам, просмотр уровней и смена сборки. */
import { useState } from 'react';
import { cardOf, isLegendary, RELICS, UPGRADES } from '../../src/domain/content/cards';
import { FUSIONS } from '../../src/domain/content/fusions';
import { run } from '../../src/domain/state/state';
import { readyFusions, takenSlots } from '../../src/domain/rules/fusions';
import { relicLimit } from '../../src/domain/rules/perks';
import { Picture, PixelIcon } from '../../src/app/ui/common/picture';
import { Tabs } from '../../src/app/ui/common/tabs';
import { useGameState } from '../../src/app/ui/hooks/use-game-state';
import type { PerkId } from './loadout';
import {
  blockedReason,
  buildKey,
  BUILDS,
  clearBuild,
  editingBlocked,
  equipped,
  isUpgrade,
  levelOf,
  PERKS,
  setPerk,
  toggleFusion,
  unlock,
} from './loadout';

const normalize = (text: string) => text.toLowerCase().replaceAll('ё', 'е').trim();

function matches(id: PerkId, query: string, build: string) {
  const card = cardOf(id);
  if (build && card.build !== build) return false;
  const text =
    'max' in card ? Array.from({ length: card.max }, (_, i) => card.text(i + 1)).join(' ') : card.text;
  return normalize([id, card.name, card.build, text, unlock(id)?.name].join(' ')).includes(query);
}

type Filter = 'all' | 'upgrade' | 'relic' | 'equipped';

export function Catalog() {
  useGameState(buildKey);
  useGameState(editingBlocked);
  const [filter, setFilter] = useState<Filter>('all');
  const [query, setQuery] = useState('');
  const [build, setBuild] = useState('');
  const current = equipped();
  const tabs = [
    ['all', `Все · ${PERKS.length}`],
    ['upgrade', `Обычные · ${Object.keys(UPGRADES).length}`],
    ['relic', `Редкие · ${Object.keys(RELICS).length}`],
    ['equipped', `В сборке · ${current.length}`],
  ] as const;
  const term = normalize(query);
  const list = PERKS.filter(id => {
    if (filter === 'equipped' && !levelOf(id)) return false;
    if (filter === 'upgrade' && !isUpgrade(id)) return false;
    if (filter === 'relic' && isUpgrade(id)) return false;
    return matches(id, term, build);
  });
  function reset() {
    setQuery('');
    setBuild('');
    setFilter('all');
  }
  return (
    <section className="perk-catalog" aria-label="Каталог причмочек">
      <div className="perk-filters">
        <Tabs id="perkTabs" label="Причмочки" tabs={tabs} current={filter} onSelect={setFilter} />
        <input
          type="search"
          aria-label="Поиск причмочек"
          placeholder="Поиск по эффекту"
          value={query}
          onChange={e => setQuery(e.target.value)}
        />
        <select aria-label="Направление сборки" value={build} onChange={e => setBuild(e.target.value)}>
          <option value="">Все сборки</option>
          {BUILDS.map(name => (
            <option key={name}>{name}</option>
          ))}
        </select>
      </div>
      <div className="perk-grid" key={filter + build + query}>
        {list.map(id => (
          <PerkCard key={id} id={id} />
        ))}
        {!list.length && (
          <div className="perk-empty">
            <p>{filter === 'equipped' && !current.length ? 'Сборка пока пустая' : 'Ничего не найдено'}</p>
            <button type="button" onClick={reset}>
              Показать все причмочки
            </button>
          </div>
        )}
      </div>
    </section>
  );
}

function PerkCard({ id }: { id: PerkId }) {
  const card = cardOf(id);
  const [preview, setPreview] = useState(1);
  const taken = levelOf(id);
  const level = taken || preview;
  const reason = blockedReason(id);
  const achievement = unlock(id);
  return (
    <article data-perk={id} className="perk-card" data-active={!!taken} aria-label={card.name}>
      <header>
        <Picture of={card} />
        <div>
          <h2>
            {card.name}
            {isLegendary(id) && ' · легендарная'}
          </h2>
          <small>
            {card.build}
            {!isUpgrade(id) && <b> · Редкая</b>}
          </small>
        </div>
      </header>
      <p>{'max' in card ? card.text(level) : card.text}</p>
      {achievement && <small title={achievement.text}>За достижение «{achievement.name}»</small>}
      <footer>
        {'max' in card && (
          <div className="perk-levels" role="group" aria-label="Уровень">
            Ур.
            {Array.from({ length: card.max }, (_, i) => i + 1).map(n => (
              <button
                type="button"
                key={n}
                aria-label={`Уровень ${n}`}
                aria-pressed={level === n}
                disabled={!!taken && !!reason}
                title={card.text(n)}
                onClick={() => {
                  setPreview(n);
                  if (taken) setPerk(id, n);
                }}
              >
                {n}
              </button>
            ))}
          </div>
        )}
        <button
          type="button"
          className="perk-pick"
          title={reason ?? undefined}
          disabled={!!reason}
          onClick={() => setPerk(id, taken ? 0 : level)}
        >
          {taken ? '− Убрать' : '+ Взять'}
        </button>
      </footer>
      {reason && !editingBlocked() && <small>{reason}</small>}
    </article>
  );
}

export function Build() {
  useGameState(buildKey);
  const current = equipped();
  return (
    <section className="perk-build" aria-label="Моя сборка">
      <header>
        <h2>
          Сборка <span>{current.length}</span>
        </h2>
        <button type="button" onClick={clearBuild} disabled={!current.length}>
          Очистить
        </button>
      </header>
      <small>
        Редкие · {takenSlots()} из {relicLimit()}
      </small>
      {[...run.fusions, ...readyFusions()].map(id => (
        <button type="button" key={id} title={FUSIONS[id].text} onClick={() => toggleFusion(id)}>
          {run.fusions.includes(id) ? 'Разобрать' : 'Сплавить'}: {FUSIONS[id].name}
        </button>
      ))}
      {current.length ? (
        <div className="perk-slots">
          {current.map(id => {
            const card = cardOf(id);
            const reason = blockedReason(id);
            return (
              <div key={id} title={reason ?? ('max' in card ? card.text(levelOf(id)) : card.text)}>
                <Picture of={card} />
                <strong>{card.name}</strong>
                <small>{isUpgrade(id) ? `Ур. ${levelOf(id)}` : 'Редкая'}</small>
                <button
                  type="button"
                  aria-label={`Убрать ${card.name}`}
                  disabled={!!reason}
                  onClick={() => setPerk(id, 0)}
                >
                  ✕
                </button>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="perk-empty">
          <PixelIcon name="chest" />
          <b>Пока пусто</b>
          <p>Выбери уровень и нажми «Взять». Можно начать и без причмочек.</p>
        </div>
      )}
    </section>
  );
}
