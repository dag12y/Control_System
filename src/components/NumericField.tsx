import React, { useEffect, useState } from 'react';

interface NumericFieldProps {
  id: string;
  label: string;
  unit?: string;
  value: number;
  onChange: (num: number) => void;
  step?: number;
  hint?: string;
  error?: string;
}

export const NumericField: React.FC<NumericFieldProps> = ({
  id,
  label,
  unit,
  value,
  onChange,
  step = 0.1,
  hint,
  error,
}) => {
  const [text, setText] = useState<string>(() =>
    Number.isFinite(value) ? String(Number(value.toFixed(6))) : '',
  );
  const [focused, setFocused] = useState(false);

  // Sync external changes (e.g. preset selection or pole dragging) when not actively editing
  useEffect(() => {
    if (!focused && Number.isFinite(value)) {
      const formatted = String(Number(value.toFixed(6)));
      setText(formatted);
    }
  }, [value, focused]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const next = e.target.value;
    setText(next);

    const trimmed = next.trim();
    if (trimmed === '' || trimmed === '-' || trimmed === '.' || trimmed === '-.') {
      onChange(NaN);
      return;
    }

    const parsed = Number(trimmed);
    if (Number.isFinite(parsed)) {
      onChange(parsed);
    } else {
      onChange(NaN);
    }
  };

  const handleBlur = () => {
    setFocused(false);
    // Do NOT silently overwrite invalid user-entered text!
  };

  const isEmptyOrNan = !Number.isFinite(value);
  const effectiveError =
    error || (isEmptyOrNan ? `${label} must be a valid finite number.` : undefined);

  return (
    <div className="space-y-1">
      <div className="flex items-baseline justify-between gap-2">
        <label
          htmlFor={id}
          className="text-xs font-medium text-slate-700 dark:text-slate-300"
        >
          {label}
        </label>
        {unit && (
          <span className="text-[11px] font-mono text-slate-400 dark:text-slate-500">
            {unit}
          </span>
        )}
      </div>
      <input
        id={id}
        type="text"
        inputMode="decimal"
        value={text}
        onFocus={() => setFocused(true)}
        onBlur={handleBlur}
        onChange={handleChange}
        aria-invalid={Boolean(effectiveError)}
        className={`w-full px-3 py-2 rounded-lg text-sm font-mono tabular-nums border transition-colors bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 ${
          effectiveError
            ? 'border-rose-500 focus:ring-rose-500/25'
            : 'border-slate-200 dark:border-slate-700 focus:border-sky-500 dark:focus:border-cyan-400 focus:ring-sky-500/20 dark:focus:ring-cyan-400/20'
        }`}
        placeholder={`e.g. ${step}`}
      />
      {effectiveError ? (
        <p className="text-[11px] text-rose-600 dark:text-rose-400 leading-snug">
          {effectiveError}
        </p>
      ) : hint ? (
        <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
          {hint}
        </p>
      ) : null}
    </div>
  );
};
