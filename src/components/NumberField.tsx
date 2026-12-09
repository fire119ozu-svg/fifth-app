import { useEffect, useState } from 'react';

/** 全角数字・カンマを許容して数値化 */
export function parseNumber(text: string): number | undefined {
  const t = text
    .replace(/[０-９．]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .replace(/[,，\s]/g, '');
  if (t === '') return undefined;
  const n = Number(t);
  return Number.isFinite(n) ? n : NaN;
}

interface Props {
  id: string;
  label: string;
  value: number | undefined;
  onChange: (v: number | undefined) => void;
  placeholder?: string;
  suffix?: string;
  hint?: string;
  error?: string;
}

/** iOSで数字キーパッドを出しつつ、小数入力もできるフィールド */
export function NumberField({ id, label, value, onChange, placeholder, suffix, hint, error }: Props) {
  const [text, setText] = useState(value === undefined ? '' : String(value));
  useEffect(() => {
    const parsed = parseNumber(text);
    if (parsed !== value && !(Number.isNaN(parsed) && value === undefined)) setText(value === undefined ? '' : String(value));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
  return (
    <div className="field">
      <label htmlFor={id} className="field__label">{label}</label>
      <div className="field__row">
        <input
          id={id}
          className={`input ${error ? 'input--error' : ''}`}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          enterKeyHint="done"
          value={text}
          placeholder={placeholder}
          onChange={(e) => {
            setText(e.target.value);
            const n = parseNumber(e.target.value);
            onChange(n === undefined || Number.isNaN(n) ? undefined : n);
          }}
        />
        {suffix && <span className="field__suffix">{suffix}</span>}
      </div>
      {error ? <p className="field__error">{error}</p> : hint ? <p className="field__hint">{hint}</p> : null}
    </div>
  );
}

/** 容器数などの整数ステッパー */
export function Stepper({ id, label, value, onChange, min = 1 }: { id: string; label: string; value: number; onChange: (v: number) => void; min?: number }) {
  return (
    <div className="field">
      <label htmlFor={id} className="field__label">{label}</label>
      <div className="stepper">
        <button type="button" className="stepper__btn" aria-label="減らす" onClick={() => onChange(Math.max(min, value - 1))} disabled={value <= min}>−</button>
        <input
          id={id}
          className="input stepper__input"
          type="text"
          inputMode="numeric"
          value={String(value)}
          onChange={(e) => {
            const n = parseInt(e.target.value.replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0)), 10);
            onChange(Number.isFinite(n) ? Math.max(min, n) : min);
          }}
        />
        <button type="button" className="stepper__btn" aria-label="増やす" onClick={() => onChange(value + 1)}>＋</button>
      </div>
    </div>
  );
}
