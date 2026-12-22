// Controles básicos: selector segmentado, chips y botón de flecha.
import type { InputHTMLAttributes, Ref } from 'react';
import { cleanAmountInput } from '../../core/money';
import { useI18n } from '../i18n';
import { Icon } from './Icon';

type Option<T extends string> = { value: T; label: string };

export function Segmented<T extends string>({ options, value, onChange, label }: { options: Option<T>[]; value: T; onChange: (v: T) => void; label: string }) {
  return (
    <div className="segmented" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} aria-pressed={o.value === value} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Chips({ options, value, onChange, label }: { options: string[]; value: string; onChange: (v: string) => void; label: string }) {
  return (
    <div className="chips" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o} className="chip" aria-pressed={o === value} onClick={() => onChange(o)}>
          {o}
        </button>
      ))}
    </div>
  );
}

export function PeriodNav({ label, onPrev, onNext }: { label: string; onPrev: () => void; onNext: () => void }) {
  const { t } = useI18n();
  return (
    <div className="period">
      <button className="icon-btn" onClick={onPrev} aria-label={t('common.previous')}>
        <Icon name="chevron-left" />
      </button>
      <b>{label}</b>
      <button className="icon-btn" onClick={onNext} aria-label={t('common.next')}>
        <Icon name="chevron-right" />
      </button>
    </div>
  );
}

/**
 * Campo de importe: como mucho dos decimales al escribir y al pegar, con coma o punto. La
 * comprobación final sigue en `parseAmount` (core) al guardar.
 */
export function MoneyInput({ value, onChange, ...rest }: Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'onPaste'> & { value: string; onChange: (v: string) => void; ref?: Ref<HTMLInputElement> }) {
  return (
    <input
      inputMode="decimal"
      autoComplete="off"
      {...rest}
      value={value}
      onChange={(e) => onChange(cleanAmountInput(e.target.value))}
      onPaste={(e) => {
        const text = e.clipboardData.getData('text');
        if (!text) return;
        e.preventDefault();
        const el = e.currentTarget;
        const start = el.selectionStart ?? value.length;
        const end = el.selectionEnd ?? value.length;
        onChange(cleanAmountInput(value.slice(0, start) + cleanAmountInput(text, true) + value.slice(end)));
      }}
    />
  );
}
