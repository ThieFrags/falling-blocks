/** кнопка-переключатель */
import { useGameState } from '../../src/app/ui/hooks/use-game-state';

interface ToggleProps {
  id: string;
  label: string;
  isOn: () => boolean;
  onSwitch: (on: boolean) => void;
}

export function Toggle({ id, label, isOn, onSwitch }: ToggleProps) {
  const on = useGameState(isOn);
  return (
    <button className="btn small" type="button" id={id} aria-pressed={on} onClick={() => onSwitch(!on)}>
      {label}
    </button>
  );
}
