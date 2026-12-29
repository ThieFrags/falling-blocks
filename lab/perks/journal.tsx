/** Редактируемый журнал в Markdown. Замер вставляется в момент нажатия, в том числе на паузе. */
import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { cardOf, SOUVENIRS } from '../../src/domain/content/cards';
import { BOSSES } from '../../src/domain/content/bosses';
import { boss, game, run, tools } from '../../src/domain/state/state';
import { togglePause } from '../../src/domain/mechanics/match/match';
import { PixelIcon } from '../../src/app/ui/common/picture';
import { equipped, isUpgrade, levelOf } from './loadout';
import { modeName, RESOURCE_PACK, SCENES, trial, usedAids } from './trial';

const KEY = 'perk-lab-journal';

function snapshot() {
  const build = equipped().map(id => cardOf(id).name + (isUpgrade(id) ? ` ур. ${levelOf(id)}` : ''));
  const lines = [
    `- **${modeName()}** · ${SCENES[trial.scene].name}, этаж ${trial.floor}, зерно ${trial.seed}`,
    trial.supplies
      ? `  - Стенд выдал по ${RESOURCE_PACK} каждого ресурса на старте`
      : '  - Без стартового запаса от стенда',
    `  - ${build.join(', ') || 'Без причмочек'}`,
    `  - Сувениры: ${run.souvenirs.map(id => SOUVENIRS[id].name.toLowerCase()).join(', ') || 'нет'}`,
  ];
  if (game.state !== 'idle') {
    const { S, I, Y } = tools.stock;
    lines.push(
      `  - Этаж ${run.floor}, очки ${game.score}, ряды ${game.lines}, жизни ${run.lives}`,
      `  - Палки ${S}, железо ${I}, порох ${Y}, предметов создано ${run.crafted}`,
    );
    if (boss.key) lines.push(`  - ${BOSSES[boss.key].name} · ${boss.hp}/${boss.maxHp}`);
    if (usedAids.size)
      lines.push('  - Помощь стенда · ' + [...usedAids].map(([name, n]) => `${name} ×${n}`).join(', '));
  }
  return lines.join('\n') + '\n  - ';
}

function readJournal() {
  try {
    return localStorage.getItem(KEY) ?? '';
  } catch {
    return '';
  }
}

export function Journal() {
  const dialog = useRef<HTMLDialogElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const [text, setText] = useState(readJournal);
  const [saved, setSaved] = useState(true);
  const [status, setStatus] = useState('');
  function write(value: string) {
    setText(value);
    setStatus('');
    try {
      localStorage.setItem(KEY, value);
      setSaved(true);
    } catch {
      setSaved(false);
    }
  }
  function insert() {
    const next = (text.trim() ? text.trimEnd() + '\n\n' : '') + snapshot();
    flushSync(() => write(next));
    const input = field.current!;
    input.focus();
    input.setSelectionRange(next.length, next.length);
    input.scrollTop = input.scrollHeight;
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setStatus('Скопировано');
    } catch {
      field.current!.select();
      setStatus('Нажми Ctrl+C, чтобы скопировать выделенное');
    }
  }
  return (
    <div className="perk-journal">
      <button
        type="button"
        onClick={() => {
          if (game.state === 'play') togglePause();
          setStatus('');
          dialog.current!.showModal();
        }}
      >
        <PixelIcon name="book" />
        Журнал тестов
      </button>
      <dialog ref={dialog} aria-label="Журнал тестов">
        <div className="dialog-head">
          <h2>Журнал тестов</h2>
          <button type="button" aria-label="Закрыть журнал" onClick={() => dialog.current!.close()}>
            ✕
          </button>
        </div>
        <p>Добавь замер и допиши наблюдения. Текст в Markdown можно вставить в Obsidian.</p>
        <textarea
          value={text}
          ref={field}
          aria-label="Записи"
          rows={14}
          onChange={e => write(e.target.value)}
        />
        <div className="dialog-foot">
          <button type="button" className="btn primary" onClick={insert}>
            Добавить замер
          </button>
          <button type="button" className="btn" disabled={!text} onClick={copy}>
            Скопировать всё
          </button>
        </div>
        <small role="status">
          {status ||
            (saved
              ? 'Журнал хранится в этом браузере'
              : 'Запись не сохранилась. Скопируй текст перед выходом.')}
        </small>
      </dialog>
    </div>
  );
}
