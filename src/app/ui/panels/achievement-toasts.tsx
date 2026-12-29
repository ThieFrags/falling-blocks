/** карточка, которая выезжает, когда получено достижение */
import { useLayoutEffect, useRef } from 'react';
import { cardOf } from '../../../domain/content/cards';
import { InfoRow } from '../common/info-row';
import { Picture } from '../common/picture';
import { useGameState } from '../hooks/use-game-state';
import { removeToast, uiState } from '../state';
import type { Toast } from '../state';

const TOAST_MS = 6000;
const SLIDE = [
  { transform: 'translateX(120%)' },
  { transform: 'none', offset: 0.06 },
  { transform: 'none', offset: 0.94 },
  { transform: 'translateX(120%)' },
];

export function AchievementToasts() {
  const toasts = useGameState(() => uiState.toasts);
  return (
    <div id="awardToasts" role="status">
      {toasts.map(toast => (
        <AchievementToast key={toast.id} toast={toast} />
      ))}
    </div>
  );
}

function AchievementToast({ toast: { id, achievement } }: { toast: Toast }) {
  const box = useRef<HTMLDivElement>(null);
  const card = cardOf(achievement.opens);

  useLayoutEffect(() => {
    const slide = box.current!.animate(SLIDE, { duration: TOAST_MS, easing: 'ease-out' });
    slide.onfinish = () => removeToast(id);
    return () => slide.cancel();
  }, [id]);

  return (
    <InfoRow
      ref={box}
      picture={<Picture of={card} />}
      name={`Достижение: ${achievement.name}`}
      text={`Открыта причмочка «${card.name}»`}
      className="panel award-toast"
    />
  );
}
