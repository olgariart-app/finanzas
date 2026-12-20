// Controles básicos: selector segmentado, chips y botón de flecha.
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
