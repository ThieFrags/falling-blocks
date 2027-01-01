/** выбор сложности: картинки и подпись о скорости */
import type { DifficultyKey } from '../../../domain/types';
import { DIFFICULTIES, DIFFICULTY_KEYS } from '../../../domain/config/shared/difficulty-levels';
import { describeSpeed } from '../../../domain/rules/difficulty';
import { Chips } from './chips';

const LEVELS = DIFFICULTY_KEYS.map(key => [key, DIFFICULTIES[key].name, DIFFICULTIES[key].icon] as const);

interface DifficultyPickerProps {
  current: DifficultyKey;
  onPick: (level: DifficultyKey) => void;
  note?: string; // что ещё меняет сложность в этом режиме
}

export const DifficultyPicker = ({ current, onPick, note }: DifficultyPickerProps) => (
  <fieldset className="chips" id="level">
    <legend>Сложность</legend>
    <Chips id="levelList" name="level" options={LEVELS} current={current} onPick={onPick} />
    <p id="levelSpeed">{describeSpeed(DIFFICULTIES[current])}</p>
    {note && <p id="levelNote">{note}</p>}
  </fieldset>
);
