/** кнопка в меню и окно достижений */
import { createPortal } from 'react-dom';
import type { AchievementId } from '../../../domain/types';
import { keys } from '../../../domain/common/utils';
import { ACHIEVEMENTS } from '../../../domain/content/achievements';
import { cardOf } from '../../../domain/content/cards';
import { progress } from '../../../domain/state/state';
import { $ } from '../../common/dom';
import { Dialog } from '../common/dialog';
import { InfoRow } from '../common/info-row';
import { Picture, PixelIcon } from '../common/picture';
import { useGameState } from '../hooks/use-game-state';
import { openDialog, uiState } from '../state';

const IDS = keys(ACHIEVEMENTS);

export function Achievements() {
  const isOpen = useGameState(() => uiState.dialog === 'awards');
  const done = useGameState(() => Object.keys(progress.done).length);

  return (
    <>
      {createPortal(
        <button className="btn" id="awardsOpen" type="button" onClick={() => openDialog('awards')}>
          Достижения {done} / {IDS.length}
        </button>,
        $('awardsSlot'),
      )}
      {isOpen && (
        <Dialog id="awards" title="Достижения" closeLabel="Закрыть достижения">
          <p className="note">
            Каждое открывает новую причмочку: она начнёт попадаться в рогалике и в «Подъёме».
          </p>
          <div id="awardList">
            {IDS.map(id => (
              <AchievementRow key={id} id={id} />
            ))}
          </div>
        </Dialog>
      )}
    </>
  );
}

function AchievementRow({ id }: { id: AchievementId }) {
  const { name, text, need, scope, opens } = ACHIEVEMENTS[id];
  const isDone = useGameState(() => !!progress.done[id]);
  const count = useGameState(() => progress.count[id] ?? 0);
  const card = cardOf(opens);
  const about = 'max' in card ? card.text(1) : card.text;

  return (
    <InfoRow
      picture={isDone ? <Picture of={card} /> : <PixelIcon name="lock" />}
      name={name}
      text={text}
      className={isDone ? 'award-row done' : 'award-row'}
      note={
        <span className="award-opens">
          {isDone ? 'Открыта' : 'Откроет'} причмочка «{card.name}»: {about[0].toLowerCase() + about.slice(1)}
        </span>
      }
    >
      {!isDone && need > 1 && scope === 'total' && (
        <b className="award-count">
          {count} / {need}
        </b>
      )}
    </InfoRow>
  );
}
