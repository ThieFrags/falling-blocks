/** окно поверх поля: пауза, проигрыш, победа */
import { boss, run } from '../../../domain/state/state';
import { continueGame, openMenu } from '../../../domain/mechanics/match/match';
import { BuildList } from '../common/build-list';
import { PixelIcon } from '../common/picture';
import { BestiaryButton } from '../dialogs/bestiary';
import { useGameState } from '../hooks/use-game-state';
import { uiState } from '../state';

const TONES = { pause: 'cover', dead: 'cover dead', won: 'cover won' };

export function GameOverlay() {
  const overlay = useGameState(() => uiState.overlay);
  if (!overlay) return null;
  const { title, button, tone, result, isRecord } = overlay;
  return (
    <div className={TONES[tone]} id="over">
      {tone === 'dead' && (
        <div id="skull" role="img" aria-label="Череп">
          <PixelIcon name="skull" />
        </div>
      )}
      <div id="msg">{title}</div>
      {result && (
        <dl id="result">
          {result.map(([name, value]) => (
            <div key={name}>
              <dt>{name}</dt>
              <dd>{value}</dd>
            </div>
          ))}
          {isRecord && <div className="record">Новый рекорд!</div>}
        </dl>
      )}
      {tone === 'pause' && run.active && (
        <div id="pauseBuild" className="build">
          <BuildList />
        </div>
      )}
      <button className="btn primary" id="start" type="button" onClick={continueGame}>
        {button}
      </button>
      {tone === 'pause' && boss.key && <BestiaryButton />}
      <button className="btn" id="menu" type="button" onClick={openMenu}>
        В меню
      </button>
    </div>
  );
}
