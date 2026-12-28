/** ряд вкладок */
interface TabsProps<K extends string> {
  id: string;
  label: string;
  tabs: readonly (readonly [key: K, title: string])[];
  current: K;
  onSelect: (key: K) => void;
}

export const Tabs = <K extends string>({ id, label, tabs, current, onSelect }: TabsProps<K>) => (
  <div className="tabs" id={id} role="tablist" aria-label={label}>
    {tabs.map(([key, title]) => (
      <button
        key={key}
        type="button"
        role="tab"
        data-tab={key}
        aria-selected={key === current}
        onClick={() => onSelect(key)}
      >
        {title}
      </button>
    ))}
  </div>
);
