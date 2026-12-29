/** плашки поверх поля */
import { useLayoutEffect, useRef } from 'react';
import type { RefObject } from 'react';
import { BEATS } from '../../../domain/content/song';
import { PRANKS } from '../../../domain/content/pranks';
import { game, prank, rhythm } from '../../../domain/state/state';
import { isLocked } from '../../../domain/rules/quiz';
import { PixelIcon } from '../common/picture';
import { RecipeGrid } from '../common/recipe-grid';
import { useGameState } from '../hooks/use-game-state';
import { uiState } from '../state';

// message: новый объект запускает анимацию заново, null её обрывает
function useFlash(
  box: RefObject<HTMLElement | null>,
  message: object | null,
  frames: Keyframe[],
  options: KeyframeAnimationOptions,
) {
  useLayoutEffect(() => {
    if (!message) return;
    const animation = box.current!.animate(frames, options);
    return () => animation.cancel();
    // кадры и длительность зависят только от сообщения
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [message]);
}

const BONUS_MS = 1900,
  MISTAKE_MS = 2800,
  RECIPE_MS = 4500, // ошибка с рецептом: его надо успеть рассмотреть
  VERDICT_MS = 700; // «Точно», «Мимо»

const POP = [
  { opacity: 0, transform: 'scale(.7)' },
  { opacity: 1, transform: 'scale(1)', offset: 0.12 },
  { opacity: 1, offset: 0.8 },
  { opacity: 0 },
];

// короткая плашка о бонусе посреди поля
export function BonusPop() {
  const bonus = useGameState(() => uiState.bonus);
  const box = useRef<HTMLDivElement>(null);
  useFlash(box, bonus, POP, { duration: BONUS_MS });
  return (
    <div id="pop" role="status" ref={box}>
      {bonus?.text}
    </div>
  );
}

const fadeAfter = (offset: number) => [{ opacity: 1 }, { opacity: 1, offset }, { opacity: 0 }];

// красная плашка с верным ответом и рецептом, если это был крафт
export function MistakeToast() {
  const mistake = useGameState(() => uiState.mistake);
  const box = useRef<HTMLDivElement>(null);
  useFlash(box, mistake, fadeAfter(0.85), { duration: mistake?.cells ? RECIPE_MS : MISTAKE_MS });
  return (
    <div id="toast" role="status" ref={box}>
      {mistake?.text}
      {mistake?.cells && <RecipeGrid cells={mistake.cells} isMini />}
    </div>
  );
}

// оценка нажатия в ритме, а перед песней отсчёт
export function Judge() {
  const verdict = useGameState(() => uiState.verdict);
  const left = useGameState(beatsToStart);
  const box = useRef<HTMLDivElement>(null);
  useFlash(box, left ? null : verdict, fadeAfter(0.6), { duration: VERDICT_MS, fill: 'forwards' });
  return (
    <div id="judge" role="status" className={left || verdict?.good ? 'good' : 'bad'} ref={box}>
      {left ? 'Приготовься: ' + left : verdict?.text}
    </div>
  );
}

function beatsToStart() {
  if (rhythm.pos === null) return 0;
  return Math.min(BEATS, Math.max(0, Math.ceil(rhythm.bar * BEATS - rhythm.pos)));
}

export function LockBadge() {
  const isShown = useGameState(() => isLocked() && !['over', 'idle', 'quiz'].includes(game.state));
  return (
    isShown && (
      <div id="badge">
        <PixelIcon name="lock" />
        Сначала вопрос
      </div>
    )
  );
}

// какая пакость идёт или вот-вот начнётся
function shownPrank() {
  if (!['play', 'quiz', 'aim', 'pause'].includes(game.state)) return null;
  return prank.next ?? (prank.left ? prank.kind : (game.piece.prank ?? null));
}

// через сколько секунд начнётся или сколько фигур осталось
function prankLeft() {
  if (prank.next) return ' через ' + Math.ceil(prank.warn / 1000);
  const left = prank.left + (game.piece?.prank && game.piece.prank === shownPrank() ? 1 : 0);
  return left > 1 ? ' ×' + left : '';
}

export function PrankBadge() {
  const kind = useGameState(shownPrank);
  const isSoon = useGameState(() => !!prank.next);
  const left = useGameState(prankLeft);
  return (
    <div id="prank" role="status" className={isSoon ? 'soon' : undefined} hidden={!kind}>
      {kind && (
        <>
          <PixelIcon name={PRANKS[kind].icon} />
          <span>{PRANKS[kind].name + left}</span>
        </>
      )}
    </div>
  );
}

export function AimHint() {
  const isAiming = useGameState(() => game.state === 'aim');
  return isAiming && <div id="aim">Кирка: выбери блок. Стрелки и Enter или клик, Esc отмена</div>;
}
