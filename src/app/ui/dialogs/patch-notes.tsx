/** кнопка в меню и окно патчноута */
import { useState } from 'react';
import type { Patch, PatchTag } from '../../../domain/types';
import { keys } from '../../../domain/common/utils';
import { PATCHES, PATCH_TAGS } from '../../../domain/content/patches';
import { load, save } from '../../../domain/ports/saves';
import { Dialog } from '../common/dialog';
import { useGameState } from '../hooks/use-game-state';
import { openDialog, uiState } from '../state';

const LATEST = PATCHES[0];

export function PatchNotes() {
  const isOpen = useGameState(() => uiState.dialog === 'patchNotes');
  return (
    isOpen && (
      <Dialog id="patchNotes" title="Что нового" closeLabel="Закрыть патчноут">
        <div id="patchList">
          {PATCHES.map(patch => (
            <PatchEntry key={patch.version} patch={patch} />
          ))}
        </div>
      </Dialog>
    )
  );
}

// видна только в меню, см. styles/patch-notes
export function PatchButton() {
  const [isSeen, setSeen] = useState(() => load('patch-seen') === LATEST.version);

  const open = () => {
    save('patch-seen', LATEST.version);
    setSeen(true);
    openDialog('patchNotes');
  };

  return (
    <button className="btn" id="patchOpen" type="button" title="Что нового" onClick={open}>
      <span className="patch-head">
        <b>Патч {LATEST.version}</b>
        <span>{LATEST.title}</span>
        {!isSeen && <em>новое</em>}
      </span>
      <Lines lines={LATEST.short ?? []} />
    </button>
  );
}

// свежий патч раскрыт сразу
function PatchEntry({ patch }: { patch: Patch }) {
  return (
    <details className="patch" open={patch === LATEST}>
      <summary>
        <b>{patch.version}</b>
        <span>{patch.title}</span>
        {patch.date && <time>{patch.date}</time>}
      </summary>
      {keys(patch.changes).map(tag => (
        <Changes key={tag} tag={tag} lines={patch.changes[tag] ?? []} />
      ))}
    </details>
  );
}

const Changes = ({ tag, lines }: { tag: PatchTag; lines: string[] }) => (
  <>
    <h3 className={`tag-${tag}`}>{PATCH_TAGS[tag]}</h3>
    <Lines lines={lines} />
  </>
);

const Lines = ({ lines }: { lines: string[] }) => (
  <ul>
    {lines.map(line => (
      <li key={line}>{line}</li>
    ))}
  </ul>
);
