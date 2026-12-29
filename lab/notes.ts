/** замечания о музыке: хранятся в браузере, копируются текстом для чата */
const STORAGE_KEY = 'sound-lab-notes';

export interface Note {
  id: number;
  key: string; // мелодия или звук, как они называются в коде
  name: string;
  place: string;
  text: string;
}

const isNote = (note: Partial<Note> | null): note is Note =>
  typeof note?.id === 'number' &&
  [note.key, note.name, note.place, note.text].every(value => typeof value === 'string');

function read(): Note[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]');
    return Array.isArray(saved) ? saved.filter(isNote) : [];
  } catch {
    return [];
  }
}

// список заменяем целиком: по нему компоненты узнают об изменении
export const notes = { list: read() };

function update(list: Note[]) {
  notes.list = list;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
}

export const addNote = (note: Omit<Note, 'id'>) => update([...notes.list, { ...note, id: Date.now() }]);
export const removeNote = (id: number) => update(notes.list.filter(note => note.id !== id));

// по строке на замечание: «circus (Гад из табакерки), такт 5, доля 3, уровень 1: слишком резко»
export const notesText = () =>
  notes.list
    .map(({ key, name, place, text }) => `${key} (${name}), ${place}: ${text.replaceAll(/\s+/g, ' ')}`)
    .join('\n');
