// Pantalla de inicio: bienvenida, resumen del mes y últimos movimientos. Añadir se hace con el botón +.
import { useState } from 'react';
import { summarize, sortRecentFirst } from '../../core/stats';
import type { Transaction } from '../../core/types';
import type { LiveState } from '../../data';
import { deleteSampleTransactions, setMeta, undoLastChange } from '../../data';
import { COLORS } from '../../styles/palette';
import { Avatar, BrandMark } from '../components/Brand';
import { Card } from '../components/Display';
import { ConfirmSheet } from '../components/Sheet';
import { TransactionList } from '../components/TransactionList';
import { useToast } from '../components/Feedback';
import { useI18n } from '../i18n';

type Props = { data: LiveState; now: Date; onSelect: (t: Transaction) => void; onProfile: () => void };

export function HomeScreen({ data, now, onSelect, onProfile }: Props) {
  const i18n = useI18n();
  const { t } = i18n;
  const toast = useToast();
  const [confirm, setConfirm] = useState(false);
  const s = summarize(data.transactions, data.profile, { year: now.getFullYear(), month: now.getMonth() }, now);
  const hasSamples = !data.sampleDismissed && data.transactions.some((x) => x.isSample);
  const name = data.profile.name.trim();

  const clearSamples = async () => {
    await deleteSampleTransactions();
    await setMeta('sampleDismissed', true);
    toast(t('home.samplesDeleted'), { label: t('common.undo'), run: () => void undoLastChange().then(() => setMeta('sampleDismissed', false)) });
  };

  return (
    <main className="screen">
      <header className="welcome">
        <div className="welcome-bar">
          <span className="brand">
            <BrandMark /> {t('app.name')}
          </span>
          <button onClick={onProfile} aria-label={t('tab.profile')}>
            <Avatar name={name} />
          </button>
        </div>
        <h1 className="fit-title">{name ? t('home.helloName', { name }) : t('home.hello')}</h1>
        <p>{t('home.subtitle')}</p>
      </header>

      {hasSamples && (
        <div className="notice">
          <i className="dot" />
          <span>{t('home.sampleNotice')}</span>
          <button onClick={() => setConfirm(true)}>{t('home.startFresh')}</button>
        </div>
      )}

      <div className="stack">
        <Card className="summary">
          <span className="label">{t('home.left', { month: i18n.capitalize(i18n.monthName(now.getMonth())) })}</span>
          <p className="figure-xl num">{i18n.euros(s.left)}</p>
          <div className="bar" role="img" aria-label={t('home.usedAria', { pct: i18n.percent(s.incomeUsed) })}>
            <i style={{ width: `${s.incomeUsed * 100}%`, background: COLORS.brand }} />
          </div>
          <div className="summary-stats num">
            <div>
              <span className="label"><i className="dot" style={{ background: COLORS.sage }} />{t('kpi.income')}</span>
              <p className="figure">{i18n.euros(s.income)}</p>
            </div>
            <div>
              <span className="label"><i className="dot" style={{ background: COLORS.terracotta }} />{t('kpi.spent')}</span>
              <p className="figure">{i18n.euros(s.spent)}</p>
            </div>
            <div>
              <span className="label"><i className="dot" style={{ background: COLORS.blue }} />{t('kpi.setAside')}</span>
              <p className="figure">{i18n.euros(s.setAside)}</p>
            </div>
          </div>
        </Card>

        <h2 className="section-title">{t('home.recent')}</h2>
        <Card>
          <TransactionList items={sortRecentFirst(data.transactions).slice(0, 8)} onSelect={onSelect} empty={t('home.empty')} />
        </Card>
      </div>

      {confirm && (
        <ConfirmSheet
          title={t('home.confirmTitle')}
          text={t('home.confirmText')}
          confirmLabel={t('home.confirmButton')}
          onConfirm={() => void clearSamples()}
          onClose={() => setConfirm(false)}
        />
      )}
    </main>
  );
}
