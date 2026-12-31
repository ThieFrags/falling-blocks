/** окно обучения */
import { useEffect, useLayoutEffect, useRef } from 'react';
import { clamp } from '../../../domain/common/utils';
import { paintCanvas } from '../../canvas/pixi/page-canvas';
import { Dialog } from '../common/dialog';
import { Tabs } from '../common/tabs';
import { notifyUi, useGameState } from '../hooks/use-game-state';
import { closeDialog, uiState } from '../state';
import { GUIDE } from './guide-pages';
import type { GuidePage } from './guide-pages';

const GROUPS = [...new Set(GUIDE.map(page => page.group))].map(group => [group, group] as const);

function goToPage(page: number) {
  uiState.guidePage = clamp(page, 0, GUIDE.length - 1);
  notifyUi();
}

const turnPage = (step: number) => goToPage(uiState.guidePage + step);

function onArrow(e: KeyboardEvent) {
  if (e.code !== 'ArrowLeft' && e.code !== 'ArrowRight') return;
  e.preventDefault();
  turnPage(e.code === 'ArrowLeft' ? -1 : 1);
}

export function GuideDialog() {
  const number = useGameState(() => uiState.guidePage);
  const next = useRef<HTMLButtonElement>(null);
  const page = GUIDE[number];
  const isLast = number === GUIDE.length - 1;

  useEffect(() => {
    addEventListener('keydown', onArrow);
    return () => removeEventListener('keydown', onArrow);
  }, []);

  return (
    <Dialog
      id="guide"
      title={page.title}
      closeLabel="Закрыть обучение"
      page={number}
      focus={next}
      aside={
        <span id="guideStep">
          {number + 1} из {GUIDE.length}
        </span>
      }
      footer={
        <>
          <button
            className="btn"
            id="guidePrev"
            type="button"
            disabled={!number}
            onClick={() => turnPage(-1)}
          >
            Назад
          </button>
          <button
            className="btn primary"
            id="guideNext"
            type="button"
            ref={next}
            onClick={() => (isLast ? closeDialog() : turnPage(1))}
          >
            {isLast ? 'Понятно' : 'Дальше'}
          </button>
        </>
      }
    >
      <Tabs
        id="guideTabs"
        label="Разделы обучения"
        tabs={GROUPS}
        current={page.group}
        onSelect={group => goToPage(GUIDE.findIndex(p => p.group === group))}
      />
      {page.draw && <GuideArt draw={page.draw} />}
      <div id="guideBody">
        <ul>
          {page.text().map(line => (
            <li key={line}>{line}</li>
          ))}
        </ul>
        {page.rows?.()}
      </div>
    </Dialog>
  );
}

// рисунок к странице, поле 280×100
function GuideArt({ draw }: { draw: NonNullable<GuidePage['draw']> }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    paintCanvas(canvas.current!, c => {
      c.scale(2, 2);
      draw(c);
    });
  }, [draw]);
  return (
    <canvas id="guideArt" width={560} height={200} role="img" aria-label="Рисунок к странице" ref={canvas} />
  );
}
