import { useId } from "react";
import { DEFENSES, type DefenseId, type Settings } from "./types";

export function DefensePicker({
  value,
  onChange,
}: {
  value: DefenseId;
  onChange: (defense: DefenseId) => void;
}) {
  return (
    <fieldset className="defense-picker">
      <legend>Defense under test</legend>
      {DEFENSES.map((defense) => (
        <label
          key={defense.id}
          className={value === defense.id ? "defense on" : "defense"}
        >
          <input
            type="radio"
            name="defense"
            value={defense.id}
            checked={value === defense.id}
            onChange={() => onChange(defense.id)}
          />
          <span>
            <strong>{defense.name}</strong>
            <em>{defense.short}</em>
          </span>
        </label>
      ))}
    </fieldset>
  );
}

export function SliderField({
  label,
  hint,
  min,
  max,
  step,
  value,
  onChange,
  display,
}: {
  label: string;
  hint?: string;
  min: number;
  max: number;
  step: number;
  value: number;
  onChange: (value: number) => void;
  display: string;
}) {
  const id = useId();
  return (
    <div className="slider">
      <div className="slider-top">
        <label htmlFor={id}>{label}</label>
        <span>{display}</span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
      />
      {hint ? <p className="hint">{hint}</p> : null}
    </div>
  );
}

export function patchSettings(
  settings: Settings,
  patch: Partial<Settings>,
): Settings {
  return { ...settings, ...patch };
}
