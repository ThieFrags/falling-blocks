/** ползунок с подписью и значением */
import { notifyUi } from '../hooks/use-game-state';

interface SliderProps {
  id: string;
  label: string;
  hint?: string;
  value: number;
  range: [min: number, max: number, step: number];
  format: (value: number) => string;
  onChange: (value: number) => void;
}

export function Slider({ id, label, hint, value, range: [min, max, step], format, onChange }: SliderProps) {
  return (
    <label className="slider">
      <span>{label}</span>
      <output id={`${id}Out`}>{format(value)}</output>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={e => {
          onChange(+e.target.value);
          notifyUi(); // сразу: иначе React вернёт ползунок на место до следующего кадра
        }}
      />
      {hint && <small>{hint}</small>}
    </label>
  );
}
