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
} from '../../../domain/mechanics/choice';
import { collectBuild } from '../build';
import { InfoRow } from '../common/info-row';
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
      <div id="choiceBuild" className="build">
        {collectBuild().map(({ id, item, kind, text, level }) => (
          <InfoRow
            key={kind + id}
            className={`build-item ${kind}`}
            title={`${item.name}: ${text}`}
            picture={<Picture of={item} />}
            name={item.name}
            text={text}
          >
            {level > 1 && <i>{level}</i>}
          </InfoRow>
        ))}
      </div>
    </section>
  );
}

function ChoiceCard({ option, index }: { option: ChoiceOption; index: number }) {
  const { kind, name, text, note, rare, price, level = 0, max = 1 } = option;
  const isAffordable = useGameState(() => affordable(option));
  return (
    <button
      className={rare ? 'card rare' : 'card'}
      type="button"
      disabled={!isAffordable}
      onClick={() => pickChoice(index)}
    >
      <Picture of={option} />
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
