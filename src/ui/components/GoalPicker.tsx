// Selector de objetivo para «Gasto › Ahorro › Objetivo» (aportación) y «Ingreso › Ahorros»
// (retirada). Si no hay objetivos, ofrece crear uno.
import type { SavingsGoal } from '../../core/types';
import { useI18n } from '../i18n';
import { Icon } from './Icon';

type Props = { goals: readonly SavingsGoal[]; value: string | null; onChange: (id: string) => void; onCreate: () => void };

export function GoalPicker({ goals, value, onChange, onCreate }: Props) {
  const { t } = useI18n();
  return (
    <div className="goal-picker">
      <span className="field-label">{t('goalPick.label')}</span>
      {goals.length ? (
        <div className="chips" role="radiogroup" aria-label={t('goalPick.label')}>
          {goals.map((g) => (
            <button key={g.id} role="radio" className="chip chip-goal" aria-checked={value === g.id} aria-pressed={value === g.id} onClick={() => onChange(g.id)}>
              <Icon name={g.icon} size={15} /> {g.name}
            </button>
          ))}
          <button className="chip-add" onClick={onCreate}>
            <Icon name="plus" size={15} /> {t('goalPick.create')}
          </button>
        </div>
      ) : (
        <div className="goal-picker-empty">
          <span>{t('goalPick.none')}</span>
          <button className="chip-add" onClick={onCreate}>
            <Icon name="plus" size={15} /> {t('goalPick.create')}
          </button>
        </div>
      )}
    </div>
  );
}
