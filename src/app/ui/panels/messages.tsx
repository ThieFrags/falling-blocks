/** плашки сбоку от поля */
import { useLayoutEffect, useRef } from 'react';
import { squareText } from '../../../domain/common/utils';
import { PICKAXE_REACH_CELLS } from '../../../domain/config/shared/tool-effects';
import { BOSSES, describeTrick } from '../../../domain/content/bosses';
import { PRANKS } from '../../../domain/content/pranks';
import { boss, game, prank, progress, quiz } from '../../../domain/state/state';
import { isWounded } from '../../../domain/rules/boss';
import { isLocked } from '../../../domain/rules/quiz';
import { skipWarning } from '../../../domain/rules/skips';
import { CodeText } from '../common/code-text';
import { ItemPicture, PixelIcon } from '../common/picture';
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
        <PenaltyBadge />
        <PrankBadge />
        <TrickBadge />
        <GhostBadge />
        <AimHint />
        {messages.map(message => (
          <EventMessage key={message.id} message={message} />
        ))}
      </div>
    </div>
  );
}

const MESSAGE_MS = 2800,
  LONG_MESSAGE_MS = 4500; // ошибка с рецептом или штраф: их надо успеть рассмотреть

const POP = [
  { opacity: 0, transform: 'scale(.7)' },
  { opacity: 1, transform: 'scale(1)', offset: 0.1 },
  { opacity: 1, offset: 0.85 },
  { opacity: 0 },
];

// бонус, ошибка или штраф: сама исчезает, рецепт и штраф висят дольше
function EventMessage({ message: { id, text, isMistake, cells, effects } }: { message: Message }) {
  const box = useRef<HTMLDivElement>(null);
  const duration = cells || effects.length ? LONG_MESSAGE_MS : MESSAGE_MS;

  useLayoutEffect(() => {
    const pop = box.current!.animate(POP, { duration });
    pop.onfinish = () => removeMessage(id);
    return () => pop.cancel();
  }, [id, duration]);

  return (
    <div className={isMistake ? 'message mistake' : 'message'} ref={box}>
      <CodeText text={text} />
      {cells && <RecipeGrid cells={cells} isMini />}
      {effects.map(effect => (
        <span className="effect" key={effect}>
          {effect}
        </span>
      ))}
    </div>
  );
}

function LockBadge() {
  const isShown = useGameState(() => isLocked() && !['over', 'idle', 'quiz'].includes(game.state));
  const warning = useGameState(() => (isLocked() ? skipWarning() : ''));
  return (
    isShown && (
      <div id="badge">
        <strong>
          <PixelIcon name="lock" />
          Сначала вопрос
        </strong>
        <span className="effect">{warning}</span>
      </div>
    )
  );
}

// штраф за пропуск ещё действует; раненый босс злится и без него
function penaltyText() {
  if (!['play', 'quiz', 'aim', 'pause'].includes(game.state)) return '';
  if (uiState.messages.some(message => message.effects.length)) return ''; // сначала само сообщение о штрафе
  if (boss.rageLeft && !isWounded()) return `Ярость ещё ${Math.ceil(boss.rageLeft / 1000)} с`;
  return quiz.hasteLeft ? `Быстрее ещё ${Math.ceil(quiz.hasteLeft / 1000)} с` : '';
}

function PenaltyBadge() {
  const text = useGameState(penaltyText);
  return text && <div id="penalty">{text}</div>;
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

// босс готовит приём: на это время видно, какой
function TrickBadge() {
  const kind = useGameState(() =>
    ['idle', 'over'].includes(game.state) ? null : (boss.trick?.kind ?? null),
  );
  if (!kind) return null;
  const { name, icon } = describeTrick(kind);
  return (
    <div id="trick">
      <ItemPicture kind={icon} />
      <span>Готовит: {name}</span>
    </div>
  );
}

// чей призрак на поле и сколько ещё действует его правило; незнакомое объясняем целиком
function GhostBadge() {
  const key = useGameState(() =>
    ['idle', 'over'].includes(game.state) || boss.summon?.stage === 'fade'
      ? null
      : (boss.summon?.key ?? null),
  );
  const left = useGameState(() =>
    boss.summon?.stage === 'active' ? ` ·\u00a0${Math.ceil(boss.summon.left / 1000)}\u00a0с` : '',
  );
  const isKnown = useGameState(() => !!key && progress.phases.includes(key));
  if (!key) return null;
  const { name, phase } = BOSSES[key],
    { rule, brief = rule, help } = phase;
  return (
    <div id="ghost">
      <strong>{name + left}</strong>
      <span className="effect">{brief}</span>
      {!isKnown && <span className="effect help">{help}</span>}
    </div>
  );
}

function AimHint() {
  const isAiming = useGameState(() => game.state === 'aim');
  return (
    isAiming && (
      <div id="aim">
        Кирка: выбери квадрат {squareText(PICKAXE_REACH_CELLS)}. Стрелки и Enter или клик, Esc отмена
      </div>
    )
  );
}
