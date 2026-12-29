/** ряд переключателей */
import { notifyUi } from '../hooks/use-game-state';

interface ChipsProps<K extends string> {
  id: string;
  name: string; // имя группы, из него же id каждого переключателя
  options: readonly (readonly [key: K, label: string])[];
  current: K;
  onPick: (key: K) => void;
}

export const Chips = <K extends string>({ id, name, options, current, onPick }: ChipsProps<K>) => (
  <div className="chip-row" id={id}>
    {options.map(([key, label]) => (
      <label key={key}>
        <input
          type="radio"
          id={`${name}-${key}`}
          name={name}
          value={key}
          checked={key === current}
          onChange={() => {
            onPick(key);
            notifyUi(); // сразу: иначе React вернёт прежний выбор до следующего кадра
          }}
        />
        <span>{label}</span>
      </label>
    ))}
  </div>
);
