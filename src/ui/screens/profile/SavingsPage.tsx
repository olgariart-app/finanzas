// «Tus ahorros»: ahorros iniciales (opcional), lo que ya tenías al empezar a usar la app.
import { MoneyInput } from '../../components/Controls';
import { useState } from 'react';
import { parseAmount } from '../../../core/money';
import { setSavingsBalance } from '../../../data';
import { useToast } from '../../components/Feedback';
import { SubPage } from '../../components/SubPage';
import { useI18n } from '../../i18n';

/** Ahorro total opcional: se escribe a mano y solo es informativo. */
export function SavingsPage({ current, date, onClose }: { current: number | null; date: string | null; onClose: () => void }) {
  const i18n = useI18n();
  const { t } = i18n;
  const toast = useToast();
  const toText = (c: number | null) => (c === null ? '' : String(c / 100).replace('.', i18n.decimalSeparator));
  const [text, setText] = useState(toText(current));
  const [error, setError] = useState<string | null>(null);
  const save = async () => {
    const value = text.trim() ? parseAmount(text) : null;
    if (text.trim() && value === null) return setError(t('error.savingsInvalid'));
    const r = await setSavingsBalance(value);
    if (!r.ok) return setError(t(`error.${r.error}`));
    setError(null);
    toast(value === null ? t('profile.savingsRemoved') : t('common.saved'));
    onClose(); // vuelve a Perfil, ya con los cálculos actualizados
  };
  const remove = async () => {
    const previous = current;
    await setSavingsBalance(null);
    setText('');
    toast(t('profile.savingsRemoved'), { label: t('common.undo'), run: () => void setSavingsBalance(previous).then(() => setText(toText(previous))) });
  };
  return (
    <SubPage title={t('profile.savingsTitle')} onClose={onClose}>
      <div className="card">
        <label className="field-label" htmlFor="savings-balance" style={{ marginTop: 0 }}>{t('profile.savingsLabel')}</label>
        <MoneyInput className="field num" id="savings-balance" placeholder="0" value={text} onChange={setText} onKeyDown={(e) => e.key === 'Enter' && void save()} />
        {error && <p className="error">{error}</p>}
        {date && current !== null && <p className="card-sub">{t('profile.savingsUpdated', { date: i18n.fullDate(date) })}</p>}
        <p className="card-sub">{t('profile.savingsHint')}</p>
        <div className="btn-row" style={{ marginTop: 16 }}>
          {current !== null && (
            <button className="btn" onClick={() => void remove()}>
              {t('profile.savingsRemove')}
            </button>
          )}
          <button className="btn btn-primary" onClick={() => void save()}>
            {t('common.save')}
          </button>
        </div>
      </div>
    </SubPage>
  );
}
