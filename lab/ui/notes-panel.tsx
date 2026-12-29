/** замечания: что не так с мелодией или звуком и в каком месте */
import { useRef, useState } from 'react';
import { Chips } from '../../src/app/ui/common/chips';
import { useGameState } from '../../src/app/ui/hooks/use-game-state';
import { addNote, notes, notesText, removeNote } from '../notes';
import { conditionsText, placeText } from '../player';
import { soundName } from '../sounds';
import { lab } from '../state';
import { TRACK_INFO } from '../tracks';

const heardPlace = () => `${placeText()}, ${conditionsText()}`;

export function NotesPanel() {
  const track = useGameState(() => lab.track);
  const sound = useGameState(() => lab.sound);
  const list = useGameState(() => notes.list);
  const [about, setAbout] = useState<'track' | 'sound'>('track');
  const [marked, setMarked] = useState<{ track: string; place: string } | null>(null);
  const [text, setText] = useState('');
  const [copied, setCopied] = useState<'done' | 'failed' | null>(null);
  const field = useRef<HTMLTextAreaElement>(null);

  const soundNow = about === 'sound' ? sound : null;
  const mark = marked?.track === track ? marked.place : null; // отметка прошлой мелодии не подходит к новой

  const markPlace = () => {
    setMarked({ track, place: heardPlace() });
    field.current!.focus();
  };

  const add = () => {
    if (!text.trim()) return;
    addNote(
      soundNow
        ? {
            key: soundNow,
            name: soundName(soundNow),
            place: mark
              ? `поверх ${track}: ${mark}`
              : lab.useVariant
                ? 'сам по себе, вариант'
                : 'сам по себе',
            text: text.trim(),
          }
        : {
            key: track,
            name: TRACK_INFO[track].name,
            place: mark ?? `вся мелодия, ${conditionsText()}`,
            text: text.trim(),
          },
    );
    setText('');
    setMarked(null);
    setCopied(null);
  };

  const copy = () =>
    navigator.clipboard.writeText(notesText()).then(
      () => setCopied('done'),
      () => setCopied('failed'),
    );

  return (
    <aside className="panel lab-notes" id="notes">
      <h2>Замечания</h2>
      <Chips
        id="about"
        name="about"
        options={[
          ['track', TRACK_INFO[track].name],
          ['sound', sound ? `Звук: ${soundName(sound)}` : 'Звук: ещё не нажат'],
        ]}
        current={soundNow ? 'sound' : 'track'}
        onPick={setAbout}
      />
      <button className="btn" type="button" id="mark" onClick={markPlace}>
        Отметить это место
      </button>
      <p id="marked">{mark ?? 'Место не отмечено: замечание будет обо всём сразу'}</p>
      <textarea
        ref={field}
        id="noteText"
        rows={3}
        placeholder="Что не так"
        aria-label="Что не так"
        value={text}
        onChange={e => setText(e.target.value)}
        onKeyDown={e => {
          if (e.key !== 'Enter' || e.shiftKey) return;
          e.preventDefault();
          add();
          e.currentTarget.blur(); // пробел снова ставит на паузу
        }}
      />
      <button className="btn" type="button" id="noteAdd" disabled={!text.trim()} onClick={add}>
        Добавить
      </button>
      <ol id="noteList">
        {list.map(note => (
          <li key={note.id}>
            <b>{note.name}</b>
            <small>{note.place}</small>
            <span>{note.text}</span>
            <button type="button" aria-label="Удалить замечание" onClick={() => removeNote(note.id)}>
              ✕
            </button>
          </li>
        ))}
      </ol>
      <button className="btn primary" type="button" id="copy" disabled={!list.length} onClick={copy}>
        Скопировать всё
      </button>
      {copied === 'done' && <p role="status">Скопировано, вставь в чат</p>}
      {copied === 'failed' && (
        <>
          <p role="status">Браузер не дал скопировать. Выдели текст сам:</p>
          <textarea readOnly rows={4} aria-label="Все замечания" value={notesText()} />
        </>
      )}
    </aside>
  );
}
