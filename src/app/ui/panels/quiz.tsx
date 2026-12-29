/** окно вопроса поверх поля */
import type { ReactNode } from 'react';
import type { Craft } from '../../../domain/types';
import { ITEMS } from '../../../domain/content/recipes';
import { game, quiz } from '../../../domain/state/state';
import { cancelQuiz, reply, submitCraft } from '../../../domain/mechanics/questions/answers';
import { clearCraftCell, placeCraftItem, selectCraftItem } from '../../../domain/mechanics/questions/craft';
import { CodeText } from '../common/code-text';
import { IngredientIcon, Picture, PixelIcon } from '../common/picture';
import { RecipeGrid } from '../common/recipe-grid';
import { useGameState } from '../hooks/use-game-state';

export function QuizPanel() {
  const isOpen = useGameState(() => game.state === 'quiz');
  return isOpen && <OpenQuiz />;
}

function OpenQuiz() {
  const title = useGameState(() => quiz.title);
  const question = useGameState(() => quiz.question);
  const options = useGameState(() => quiz.options);
  const craft = useGameState(() => quiz.craft);
  return (
    <form className="cover" id="quiz" autoComplete="off" onSubmit={e => e.preventDefault()}>
      {craft ? (
        <CraftQuestion craft={craft} />
      ) : (
        <>
          <div id="qtitle">{title}</div>
          <div id="question">
            <CodeText text={question} />
          </div>
        </>
      )}
      <div id="choices">
        {options.map((option, i) => (
          <ChoiceButton key={option} option={option} index={i}>
            {craft?.mode === 'missing' && <IngredientIcon of={craft.choices[i]} />}
            <span>
              <CodeText text={option} />
            </span>
          </ChoiceButton>
        ))}
      </div>
      <button className="btn small" type="button" id="skip" onClick={cancelQuiz}>
        Отмена (Esc)
      </button>
    </form>
  );
}

interface ChoiceButtonProps {
  option: string;
  index: number;
  children: ReactNode;
}

function ChoiceButton({ option, index, children }: ChoiceButtonProps) {
  // в забеге причмочка встаёт рядом с неверным ответом, который она убрала
  const hint = useGameState(() => quiz.hints.find(h => h.option === index));
  return (
    <button className={hint && 'wrong'} type="button" disabled={!!hint} onClick={() => reply(option)}>
      <kbd>{index + 1}</kbd>
      {children}
      {hint && (
        <span className="not-this" title={hint.by.name}>
          <Picture of={hint.by} />
          не это
        </span>
      )}
    </button>
  );
}

const CraftQuestion = ({ craft }: { craft: Craft }) => (
  <>
    <div id="qtitle">{craft.mode === 'missing' ? 'Чего не хватает?' : 'Скрафти!'}</div>
    <div id="question">
      <PixelIcon name={craft.pic} color={craft.color} />
      <span>{craft.name}</span>
    </div>
    <div id="craft">
      {craft.mode === 'missing' ? (
        <RecipeGrid cells={craft.cells.map(cell => (cell === craft.gone ? '?' : cell))} />
      ) : (
        <CraftTable craft={craft} />
      )}
    </div>
  </>
);

type FullCraft = Extract<Craft, { mode: 'full' }>;

// полный крафт: выбери предмет и расставь по клеткам
function CraftTable({ craft }: { craft: FullCraft }) {
  const selected = useGameState(() => craft.selected);
  return (
    <>
      <div className="grid">
        {craft.placed.map((_, i) => (
          <CraftSlot key={i} craft={craft} index={i} />
        ))}
      </div>
      <div className="bar">
        {craft.items.map((item, i) => (
          <button
            key={item}
            className="slot"
            type="button"
            title={ITEMS[item][0]}
            aria-label={ITEMS[item][0]}
            aria-pressed={selected ? item === selected : undefined}
            onClick={() => selectCraftItem(i)}
          >
            <IngredientIcon of={item} />
            <i>{i + 1}</i>
          </button>
        ))}
      </div>
      <div className="hint">{selected ? ITEMS[selected][0] : 'Выбери предмет и клетки'}</div>
      <button className="btn primary small" type="button" onClick={submitCraft}>
        Скрафтить (Enter)
      </button>
    </>
  );
}

function CraftSlot({ craft, index }: { craft: FullCraft; index: number }) {
  const item = useGameState(() => craft.placed[index]);
  return (
    <button
      className="slot"
      type="button"
      aria-label={`Клетка ${index + 1}`}
      onClick={() => placeCraftItem(index)}
      onContextMenu={e => {
        e.preventDefault();
        clearCraftCell(index);
      }}
    >
      {item && <IngredientIcon of={item} />}
    </button>
  );
}
