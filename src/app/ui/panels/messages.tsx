/** плашки сбоку от поля */
import { useLayoutEffect, useRef } from 'react';
import { PRANKS } from '../../../domain/content/pranks';
import { game, prank } from '../../../domain/state/state';
import { isLocked } from '../../../domain/rules/quiz';
import { CodeText } from '../common/code-text';
import { PixelIcon } from '../common/picture';
import { RecipeGrid } from '../common/recipe-grid';
import { useGameState } from '../hooks/use-game-state';
import { removeMessage, uiState } from '../state';
import type { Message } from '../state';

// Всё сбоку: поле свободно, видно фигуру, её тень и летящие предметы.
export function Messages() {
  const messages = useGameState(() => uiState.messages);
  return (
    <div className="messages">
      <div id="messages" role="status">
        <LockBadge />
        <PrankBadge />
        <AimHint />
        {messages.map(message => (
          <EventMessage key={message.id} message={message} />
        ))}
      </div>
    </div>
  );
}

const MESSAGE_MS = 2800,
  RECIPE_MS = 4500; // ошибка с рецептом: его надо успеть рассмотреть

const POP = [
  { opacity: 0, transform: 'scale(.7)' },
  { opacity: 1, transform: 'scale(1)', offset: 0.1 },
  { opacity: 1, offset: 0.85 },
  { opacity: 0 },
];

// бонус или ошибка: сама исчезает, рецепт висит дольше
function EventMessage({ message: { id, text, isMistake, cells } }: { message: Message }) {
  const box = useRef<HTMLDivElement>(null);
  const duration = cells ? RECIPE_MS : MESSAGE_MS;

  useLayoutEffect(() => {
    const pop = box.current!.animate(POP, { duration });
    pop.onfinish = () => removeMessage(id);
    return () => pop.cancel();
  }, [id, duration]);

  return (
    <div className={isMistake ? 'message mistake' : 'message'} ref={box}>
      <CodeText text={text} />
      {cells && <RecipeGrid cells={cells} isMini />}
    </div>
  );
}

function LockBadge() {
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

function PrankBadge() {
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

function AimHint() {
  const isAiming = useGameState(() => game.state === 'aim');
  return isAiming && <div id="aim">Кирка: выбери блок. Стрелки и Enter или клик, Esc отмена</div>;
}
