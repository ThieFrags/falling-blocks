/** Замечания к боссам: хранятся в браузере, копируются текстом для чата. */
import { useState } from 'react';
import { current, lab } from './arena-state';

const STORAGE_KEY = 'boss-lab-notes';

interface Remark {
  id: number;
  boss: string;
  place: string;
  text: string;
}

const isRemark = (r: Partial<Remark> | null): r is Remark =>
  typeof r?.id === 'number' && [r.boss, r.place, r.text].every(v => typeof v === 'string');

function read(): Remark[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]');
    return Array.isArray(saved) ? saved.filter(isRemark) : [];
  } catch {
    return [];
  }
}

// к чему относится замечание: фаза, готовая ситуация или анимация
function placeNow() {
  const { legend, view } = current(),
    scene = legend.scenes.find(s => s.id === lab.sceneId),
    move = view.moves.find(m => m.id === lab.moveId);
  const phase = `фаза ${lab.battle.phase + 1} «${legend.phases[lab.battle.phase].name}»`;
  return [phase, scene && `ситуация «${scene.name}»`, move && `анимация «${move.name}»`]
    .filter(Boolean)
    .join(', ');
}

const asText = (list: Remark[]) =>
  list.map(r => `${r.boss}, ${r.place}: ${r.text.replaceAll(/\s+/g, ' ')}`).join('\n');

export function Remarks() {
  const [list, setList] = useState(read);
  const [text, setText] = useState('');
  const [copied, setCopied] = useState<'done' | 'failed' | null>(null);

  const update = (next: Remark[]) => {
    setList(next);
    setCopied(null);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  };
  const add = () => {
    if (!text.trim()) return;
    update([...list, { id: Date.now(), boss: current().legend.name, place: placeNow(), text: text.trim() }]);
    setText('');
  };
  const copy = () =>
    navigator.clipboard.writeText(asText(list)).then(
      () => setCopied('done'),
      () => setCopied('failed'),
    );

  return (
    <section className="boss-remarks">
      <h2>Замечания</h2>
      <textarea
        rows={3}
        placeholder="Что поправить у этого босса"
        aria-label="Что поправить у этого босса"
        value={text}
        onChange={e => setText(e.target.value)}
        onKeyDown={e => {
          if (e.key !== 'Enter' || e.shiftKey) return;
          e.preventDefault();
          add();
          e.currentTarget.blur(); // клавиши снова управляют фигурой
        }}
      />
      <div className="boss-row">
        <button type="button" disabled={!text.trim()} onClick={add}>
          Добавить
        </button>
        <button type="button" disabled={!list.length} onClick={copy}>
          Скопировать всё
        </button>
      </div>
      {copied === 'done' && <p role="status">Скопировано, вставь в чат</p>}
      {copied === 'failed' && (
        <>
          <p role="status">Браузер не дал скопировать. Выдели текст сам:</p>
          <textarea readOnly rows={4} aria-label="Все замечания" value={asText(list)} />
        </>
      )}
      <ol>
        {list.map(r => (
          <li key={r.id}>
            <b>{r.boss}</b> <small>{r.place}</small>
            <span>{r.text}</span>
            <button
              type="button"
              aria-label="Удалить замечание"
              onClick={() => update(list.filter(o => o.id !== r.id))}
            >
              ✕
            </button>
          </li>
        ))}
      </ol>
    </section>
  );
}
