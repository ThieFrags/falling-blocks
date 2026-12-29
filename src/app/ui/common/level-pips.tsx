/** ступеньки уровня: сколько из max уже есть */
export const LevelPips = ({ level, max }: { level: number; max: number }) => (
  <span className="pips">
    {Array.from({ length: max }, (_, i) => (
      <i key={i} className={i < level ? 'on' : ''} />
    ))}
  </span>
);
