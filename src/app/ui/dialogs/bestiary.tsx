/** бестиарий: что умеет каждый босс и как работает его вторая фаза */
import { useRef, useState } from 'react';
import type { BossKey } from '../../../domain/types';
import { percent } from '../../../domain/common/utils';
import { SECOND_PHASE_HEALTH_SHARE } from '../../../domain/config/modes/boss-phases';
import { BOSSES, BOSS_ORDER } from '../../../domain/content/bosses';
import { boss, progress } from '../../../domain/state/state';
import { drawBossSprite } from '../../canvas/sprites/boss-sprites';
import { Dialog } from '../common/dialog';
import { InfoRow } from '../common/info-row';
import { ItemPicture, PixelIcon } from '../common/picture';
import { ThrowableRow } from '../common/throwable-row';
import { useGameState } from '../hooks/use-game-state';
import { useSprite } from '../hooks/use-paint';
import { openDialog, uiState } from '../state';

export function Bestiary() {
  const isOpen = useGameState(() => uiState.dialog === 'bestiary');
  return isOpen && <BestiaryDialog />;
}

export const BestiaryButton = () => (
  <button className="btn bestiary-open" type="button" onClick={() => openDialog('bestiary')}>
    Бестиарий
  </button>
);

function BestiaryDialog() {
  const [shown, setShown] = useState<BossKey>(boss.key ?? BOSS_ORDER[0]); // в бою сразу тот, с кем дерёшься
  const { name, line, hp, tricks, items } = BOSSES[shown];
  return (
    <Dialog id="bestiary" title="Бестиарий" closeLabel="Закрыть бестиарий" page={BOSS_ORDER.indexOf(shown)}>
      <div className="bestiary-list" role="group" aria-label="Боссы">
        {BOSS_ORDER.map((key, i) => (
          <button
            key={key}
            type="button"
            data-beast={key}
            aria-label={BOSSES[key].name}
            aria-pressed={key === shown}
            onClick={() => setShown(key)}
          >
            <Portrait of={key} shift={i * 420} />
          </button>
        ))}
      </div>
      <h3>{name}</h3>
      <p className="note">
        «{line}» Здоровья в БОСС РАШ на «Обычном»: {hp}.
      </p>
      <PhaseRow of={shown} />
      <h4>Приёмы на засечках здоровья</h4>
      {tricks.map((kind, i) => (
        <ThrowableRow key={kind} kind={kind} shift={i * 0.3} isTrick />
      ))}
      <h4>Изредка кидает</h4>
      {items.map((kind, i) => (
        <ThrowableRow key={kind} kind={kind} shift={i * 0.3} />
      ))}
    </Dialog>
  );
}

function Portrait({ of, shift }: { of: BossKey; shift: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useSprite(time => drawBossSprite(canvas.current!, of, time + shift));
  return <canvas aria-hidden="true" ref={canvas} />;
}

// правило второй фазы открывается, когда игрок увидел её в бою
function PhaseRow({ of }: { of: BossKey }) {
  const { phase } = BOSSES[of];
  if (!phase) return null;
  if (!progress.phases.includes(of))
    return (
      <InfoRow
        className="beast-phase"
        picture={<PixelIcon name="lock" />}
        name="Вторая фаза: ещё не встречалась"
        text={`Начнётся, когда здоровья у босса останется ${percent(SECOND_PHASE_HEALTH_SHARE)}%.`}
      />
    );
  return (
    <InfoRow
      className="beast-phase seen"
      picture={<ItemPicture kind={phase.icon} />}
      name={`Вторая фаза: ${phase.name}`}
      text={phase.rule}
      note={<span className="beast-help">{phase.help}</span>}
    />
  );
}
