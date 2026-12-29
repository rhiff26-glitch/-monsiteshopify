interface Props<T extends string> {
  name: string;
  legend: string;
  options: Record<T, { label: string; color: string; rim?: string }>;
  value: T;
  onChange: (id: T) => void;
}

/** Choix par pastilles : de vrais boutons radio, utilisables au clavier. */
export function Swatches<T extends string>({ name, legend, options, value, onChange }: Props<T>) {
  return (
    <fieldset className="swatches">
      <legend className="sr-only">{legend}</legend>
      {(Object.keys(options) as T[]).map((id) => (
        <label key={id} title={options[id].label}>
          <input type="radio" name={name} checked={value === id} onChange={() => onChange(id)} />
          <span className="dot" style={{ backgroundColor: options[id].color, border: options[id].rim && `3px solid ${options[id].rim}` }} />
          <span className="sr-only">{options[id].label}</span>
        </label>
      ))}
      <span className="swatch-name" aria-hidden="true">{options[value].label}</span>
    </fieldset>
  );
}
