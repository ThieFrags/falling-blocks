/** карточки, товары и двери поверх игры */
import type { Choice, ChoiceOption } from '../../../domain/types';
import { resources } from '../../../domain/common/utils';
import { choice, run } from '../../../domain/state/state';
import {
  affordable,
  canReroll,
  pickChoice,
  rerollChoice,
  rerollPrice,
  skipChoice,
} from '../../../domain/mechanics/rewards/choice';
import { BuildList } from '../common/build-list';
import { LevelPips } from '../common/level-pips';
import { Picture } from '../common/picture';
import { useGameState } from '../hooks/use-game-state';

export function ChoiceScreen() {
  const open = useGameState(() => choice.open);
  return open && <OpenChoice choice={open} />;
}

function OpenChoice({ choice: open }: { choice: Choice }) {
  const options = useGameState(() => open.options); // «Сменить» кладёт сюда новый набор
  const isRerollable = useGameState(canReroll);
  const rerollText = useGameState(() =>
    run.freeRolls ? 'Сменить бесплатно' : `Сменить за ${resources(rerollPrice())}`,
  );
  return (
    <section id="choiceScreen" aria-labelledby="choiceTitle">
      <div className="choice-board" data-rare={options.every(o => o.rare) || undefined}>
        <h2 className="screen-title" id="choiceTitle">
          {open.title}
        </h2>
        <p id="choiceText">{open.text}</p>
        <div id="choiceCards" data-count={options.length}>
          {options.map((option, i) => (
            <ChoiceCard key={i} option={option} index={i} />
          ))}
        </div>
        <div className="menu-actions">
          <button
            className="btn"
            id="choiceReroll"
            type="button"
            hidden={!open.reroll}
            disabled={!isRerollable}
            onClick={rerollChoice}
          >
            {rerollText}
          </button>
          <button className="btn" id="choiceSkip" type="button" hidden={!open.skip} onClick={skipChoice}>
            {open.skipText ?? 'Пропустить'}
          </button>
        </div>
      </div>
      <div id="choiceBuild" className="build">
        <BuildList />
      </div>
    </section>
  );
}

function ChoiceCard({ option, index }: { option: ChoiceOption; index: number }) {
  const { kind, name, text, note, rare, legendary, isFusion, price, level = 0, max = 1 } = option;
  const isAffordable = useGameState(() => affordable(option));
  return (
    <button
      className={['card', rare && 'rare', legendary && 'legendary', isFusion && 'fusion']
        .filter(Boolean)
        .join(' ')}
      type="button"
      disabled={!isAffordable}
      onClick={e => {
        // detail: который это клик подряд. Лишний, после двойного клика в меню или на прошлых карточках, не в счёт
        if (e.detail <= 1) pickChoice(index);
      }}
    >
      <Picture of={option} />
      {legendary && <span className="card-badge">Легендарная</span>}
      {isFusion && <span className="card-badge">Сплав</span>}
      <span className="card-kind">{kind}</span>
      <strong>{name}</strong>
      <span className="card-text">{text}</span>
      {note && <span className="card-note">{note}</span>}
      {max > 1 && <LevelPips level={level} max={max} />}
      {price && <span className="price">{resources(price)}</span>}
      <kbd>{index + 1}</kbd>
    </button>
  );
}
