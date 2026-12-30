/** клавиши, которые работают только у этого босса */
import type { ArenaAction, Legend } from '../../../domain/arena/legend';
import { keys } from '../../../domain/common/utils';
import { useGameState } from '../hooks/use-game-state';
import { arenaKeyNames } from './arena-codes';

const USUAL_STEERING = 'Стрелки двигают, стрелка по полёту ускоряет, навстречу поворачивает.';
const LABELS: Partial<Record<ArenaAction, string>> = {
  up: '↑',
  down: '↓',
  power: 'F',
  powerLeft: 'Q',
  powerRight: 'E',
};

export function PowerHelp({ legend }: { legend: Legend }) {
  const powers = legend.powers ?? {};
  const drop = useGameState(() => arenaKeyNames('drop', legend)); // клавишу могли сменить посреди боя
  return (
    <>
      <p>{legend.steering ?? USUAL_STEERING}</p>
      {keys(powers).map(action => (
        <p key={action} className="boss-help">
          <kbd>{action === 'drop' ? drop : LABELS[action]}</kbd> {powers[action]}
        </p>
      ))}
    </>
  );
}
