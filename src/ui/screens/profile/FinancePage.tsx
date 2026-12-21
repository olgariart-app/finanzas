// «Preferencias financieras»: moneda, día en que empieza el mes, primer día de la semana y
// formato de fecha. Cambiarlas no toca las fechas ni los importes guardados.
import { CURRENCIES, DATE_FORMATS } from '../../../core/profile';
import type { Currency, DateFormat } from '../../../core/types';
import { updateProfile, type LiveState } from '../../../data';
import { Segmented } from '../../components/Controls';
import { SubPage } from '../../components/SubPage';
import { useI18n } from '../../i18n';

export function FinancePage({ data, onClose }: { data: LiveState; onClose: () => void }) {
  const i18n = useI18n();
  const { t } = i18n;
  const p = data.profile;
  const sample = '2026-12-21';
  const formatSample = (f: DateFormat) => (f === 'auto' ? t('finance.dateAuto') : f === 'dmy' ? '21/12/2026' : f === 'mdy' ? '12/21/2026' : sample);
  return (
    <SubPage title={t('finance.title')} onClose={onClose}>
      <div className="card">
        <label className="field-label" htmlFor="fin-currency" style={{ marginTop: 0 }}>{t('finance.currency')}</label>
        <select className="field" id="fin-currency" value={p.currency} onChange={(e) => void updateProfile({ currency: e.target.value as Currency })}>
          {CURRENCIES.map((c) => (
            <option key={c} value={c}>{t(`currency.${c}`)}</option>
          ))}
        </select>
        <p className="card-sub">{t('finance.currencyHint')}</p>

        <label className="field-label" htmlFor="fin-start">{t('finance.monthStart')}</label>
        <select className="field" id="fin-start" value={p.monthStartDay} onChange={(e) => void updateProfile({ monthStartDay: Number(e.target.value) })}>
          {Array.from({ length: 28 }, (_, i) => i + 1).map((d) => (
            <option key={d} value={d}>{d === 1 ? t('finance.monthStartNatural') : t('finance.monthStartDay', { day: d })}</option>
          ))}
        </select>
        <p className="card-sub">{t('finance.monthStartHint')}</p>

        <p className="field-label">{t('finance.weekStart')}</p>
        <Segmented
          label={t('finance.weekStart')}
          value={String(p.weekStartsOn)}
          onChange={(v) => void updateProfile({ weekStartsOn: v === '0' ? 0 : 1 })}
          options={[
            { value: '1', label: i18n.capitalize(i18n.weekdayName(0)) },
            { value: '0', label: i18n.capitalize(i18n.weekdayName(6)) },
          ]}
        />

        <label className="field-label" htmlFor="fin-date">{t('finance.dateFormat')}</label>
        <select className="field" id="fin-date" value={p.dateFormat} onChange={(e) => void updateProfile({ dateFormat: e.target.value as DateFormat })}>
          {DATE_FORMATS.map((f) => (
            <option key={f} value={f}>{formatSample(f)}</option>
          ))}
        </select>
        <p className="card-sub">{t('finance.example', { date: i18n.fullDate(sample) })}</p>
      </div>
    </SubPage>
  );
}
