/** кнопки и окно обучения */
import { useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { $ } from '../../common/dom';
import { Dialog } from '../common/dialog';
import { PixelIcon } from '../common/picture';
import { Tabs } from '../common/tabs';
import { goToGuidePage, openGuide, turnGuide } from '../guide';
import { useGameState } from '../hooks/use-game-state';
import { closeDialog, uiState } from '../state';
import { GUIDE } from './guide-pages';
import type { GuidePage } from './guide-pages';

const GROUPS = [...new Set(GUIDE.map(page => page.group))].map(group => [group, group] as const);

export function Guide() {
  const isOpen = useGameState(() => uiState.dialog === 'guide');
  return (
    <>
      {createPortal(
        <button
          className="icon-btn"
          id="help"
          type="button"
          aria-label="Обучение"
          title="Обучение"
          onClick={openGuide}
        >
          <PixelIcon name="question" />
        </button>,
        $('helpSlot'),
      )}
      {createPortal(
        <button className="btn" id="help2" type="button" onClick={openGuide}>
          Как играть и бонусы
        </button>,
        $('menuHelpSlot'),
      )}
      {isOpen && <GuideDialog />}
    </>
  );
}

function GuideDialog() {
  const number = useGameState(() => uiState.guidePage);
  const next = useRef<HTMLButtonElement>(null);
  const page = GUIDE[number];
  const isLast = number === GUIDE.length - 1;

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
            onClick={() => turnGuide(-1)}
          >
            Назад
          </button>
          <button
            className="btn primary"
            id="guideNext"
            type="button"
            ref={next}
            onClick={() => (isLast ? closeDialog() : turnGuide(1))}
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
        onSelect={group => goToGuidePage(GUIDE.findIndex(p => p.group === group))}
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
    const c = canvas.current!.getContext('2d')!;
    c.setTransform(2, 0, 0, 2, 0, 0);
    c.clearRect(0, 0, 280, 100);
    draw(c);
  }, [draw]);
  return (
    <canvas id="guideArt" width={560} height={200} role="img" aria-label="Рисунок к странице" ref={canvas} />
  );
}
