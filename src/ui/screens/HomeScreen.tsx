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
import { capitalize, euros, monthName } from '../format';

type Props = { data: LiveState; now: Date; onSelect: (t: Transaction) => void; onProfile: () => void };

export function HomeScreen({ data, now, onSelect, onProfile }: Props) {
  const toast = useToast();
  const [confirm, setConfirm] = useState(false);
  const s = summarize(data.transactions, data.profile, { year: now.getFullYear(), month: now.getMonth() }, now);
  const used = s.incomeUsed;
  const hasSamples = !data.sampleDismissed && data.transactions.some((t) => t.isSample);
  const name = data.profile.name.trim();

  const clearSamples = async () => {
    await deleteSampleTransactions();
    await setMeta('sampleDismissed', true);
    toast('Ejemplos borrados', { label: 'Deshacer', run: () => void undoLastChange().then(() => setMeta('sampleDismissed', false)) });
  };

  return (
    <main className="screen">
      <header className="welcome">
        <div className="welcome-bar">
          <span className="brand">
            <BrandMark /> Finanzas
          </span>
          <button onClick={onProfile} aria-label="Perfil">
            <Avatar name={name} />
          </button>
        </div>
        <h1>{name ? `Hola, ${name}` : 'Hola'}</h1>
        <p>¿Cómo va tu semana?</p>
      </header>

      {hasSamples && (
        <div className="notice">
          <i className="dot" />
          <span>Estás viendo datos de ejemplo.</span>
          <button onClick={() => setConfirm(true)}>Empezar de cero</button>
        </div>
      )}

      <div className="stack">
        <Card className="summary">
          <span className="label">{capitalize(monthName(now.getMonth()))} · te queda</span>
          <p className="figure-xl num">{euros(s.left)}</p>
          <div className="bar" aria-label={`Has usado el ${Math.round(used * 100)} % de tus ingresos`}>
            <i style={{ width: `${used * 100}%`, background: COLORS.brand }} />
          </div>
          <div className="summary-stats num">
            <div>
              <span className="label"><i className="dot" style={{ background: COLORS.sage }} />Ingresos</span>
              <p className="figure">{euros(s.income)}</p>
            </div>
            <div>
              <span className="label"><i className="dot" style={{ background: COLORS.terracotta }} />Gastado</span>
              <p className="figure">{euros(s.spent)}</p>
            </div>
            <div>
              <span className="label"><i className="dot" style={{ background: COLORS.blue }} />Ahorrado</span>
              <p className="figure">{euros(s.setAside)}</p>
            </div>
          </div>
        </Card>

        <h2 className="section-title">Últimos movimientos</h2>
        <Card>
          <TransactionList items={sortRecentFirst(data.transactions).slice(0, 8)} onSelect={onSelect} empty="Aún no hay movimientos. Pulsa + para añadir el primero." />
        </Card>
      </div>

      {confirm && (
        <ConfirmSheet
          title="¿Empezar de cero?"
          text="Se borrarán los datos de ejemplo. Tus propios movimientos se mantienen."
          confirmLabel="Borrar ejemplos"
          onConfirm={() => void clearSamples()}
          onClose={() => setConfirm(false)}
        />
      )}
    </main>
  );
}
