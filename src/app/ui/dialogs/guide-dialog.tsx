/** окно обучения */
import { useEffect, useLayoutEffect, useRef } from 'react';
import { clamp } from '../../../domain/common/utils';
import { paintCanvas } from '../../canvas/pixi/page-canvas';
import { Dialog } from '../common/dialog';
import { Tabs } from '../common/tabs';
import { notifyUi, useGameState } from '../hooks/use-game-state';
import { closeDialog, uiState } from '../state';
import type { GuidePage } from './guide-pages/page';
import { GUIDE } from './guide-pages/sections';
import type { GuideSection } from '../state';
import { keys } from '../../../domain/common/utils';

const TABS = keys(GUIDE).map(section => [section, GUIDE[section].name] as const);

function goTo(section: GuideSection, page: number) {
  uiState.guide = { ...uiState.guide, section, page: clamp(page, 0, GUIDE[section].pages.length - 1) };
  notifyUi();
}

const turnPage = (step: number) => goTo(uiState.guide.section, uiState.guide.page + step);

function onArrow(e: KeyboardEvent) {
  if (e.code !== 'ArrowLeft' && e.code !== 'ArrowRight') return;
  e.preventDefault();
  turnPage(e.code === 'ArrowLeft' ? -1 : 1);
}

export function GuideDialog() {
  const { section, page: number, hasTabs } = useGameState(() => uiState.guide);
  const next = useRef<HTMLButtonElement>(null);
  const { pages } = GUIDE[section];
  const page = pages[number];
  const isLast = number === pages.length - 1;
  const isSingle = pages.length === 1;

  useEffect(() => {
    addEventListener('keydown', onArrow);
    return () => removeEventListener('keydown', onArrow);
  }, []);

  return (
    <Dialog
      id="guide"
      title={page.title}
      closeLabel="Закрыть обучение"
      page={`${section} ${number}`}
      focus={next}
      aside={
        !isSingle && (
          <span id="guideStep">
            {number + 1} из {pages.length}
          </span>
        )
      }
      footer={
        <>
          {!isSingle && (
            <button
              className="btn"
              id="guidePrev"
              type="button"
              disabled={!number}
              onClick={() => turnPage(-1)}
            >
              Назад
            </button>
          )}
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
      {hasTabs && (
        <Tabs
          id="guideTabs"
          label="Разделы обучения"
          tabs={TABS}
          current={section}
          onSelect={key => goTo(key, 0)}
        />
      )}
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
