// Estructura de la app: datos, navegación por pestañas, fondo ambiental y hojas globales.
import { useEffect, useState } from 'react';
import { toISODate } from '../core/dates';
import type { ISODate, Transaction } from '../core/types';
import { requestPersistentStorage } from '../platform/files';
import { ToastProvider } from './components/Feedback';
import { TabBar } from './components/TabBar';
import { useAppData } from './hooks/useAppData';
import { useRoute } from './hooks/useRoute';
import { useNow } from './hooks/useToday';
import { HomeScreen } from './screens/HomeScreen';
import { AddSheet } from './screens/AddSheet';
import { Icon } from './components/Icon';
import { catchUpRecurring } from '../data';
import { CalendarScreen } from './screens/CalendarScreen';
import { EditTransactionSheet } from './screens/EditTransactionSheet';
import { ProfileScreen } from './screens/ProfileScreen';
import { ProgressScreen } from './screens/ProgressScreen';

export function App() {
  const state = useAppData();
  const [screen, go] = useRoute();
  const now = useNow();
  const [editing, setEditing] = useState<Transaction | null>(null);
  const [adding, setAdding] = useState<ISODate | null>(null);
  useEffect(() => void requestPersistentStorage().catch(() => undefined), []);
  // Al volver a la app otro día, se apuntan los ingresos y gastos fijos que toquen.
  useEffect(() => void catchUpRecurring(now).catch(() => undefined), [now]);

  return (
    <ToastProvider>
      <div className="ambient" data-screen={screen} />
      {state.status === 'cargando' && <main className="screen" aria-busy="true" />}
      {state.status === 'error' && (
        <main className="screen">
          <p className="empty">No se han podido abrir los datos. Cierra la app y vuelve a abrirla.</p>
        </main>
      )}
      {state.status === 'listo' && (
        <>
          {screen === 'home' && <HomeScreen data={state.data} now={now} onSelect={setEditing} onProfile={() => go('perfil')} />}
          {screen === 'stats' && <ProgressScreen data={state.data} now={now} />}
          {screen === 'cal' && <CalendarScreen data={state.data} now={now} onSelect={setEditing} onAddOn={setAdding} />}
          {screen === 'perfil' && <ProfileScreen data={state.data} />}
          {editing && <EditTransactionSheet transaction={editing} profile={state.data.profile} onClose={() => setEditing(null)} />}
          {adding && <AddSheet profile={state.data.profile} initialDate={adding} onClose={() => setAdding(null)} />}
          {!adding && !editing && (
            <button className="fab" aria-label="Añadir gasto o ingreso" onClick={() => setAdding(toISODate(new Date()))}>
              <Icon name="plus" size={30} strokeWidth={2.2} />
            </button>
          )}
        </>
      )}
      <TabBar current={screen} />
    </ToastProvider>
  );
}
