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
import { AddScreen } from './screens/AddScreen';
import { CalendarScreen } from './screens/CalendarScreen';
import { EditTransactionSheet } from './screens/EditTransactionSheet';
import { ProfileScreen } from './screens/ProfileScreen';
import { ProgressScreen } from './screens/ProgressScreen';

export function App() {
  const state = useAppData();
  const [screen, go] = useRoute();
  const now = useNow();
  const [editing, setEditing] = useState<Transaction | null>(null);
  const [addDate, setAddDate] = useState<ISODate>(toISODate(now));
  const [focusKey, setFocusKey] = useState(0);
  useEffect(() => void requestPersistentStorage().catch(() => undefined), []);
  useEffect(() => setAddDate(toISODate(now)), [now]);

  const addOn = (d: ISODate) => {
    setAddDate(d);
    setFocusKey((k) => k + 1);
    go('add');
  };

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
          {screen === 'add' && <AddScreen data={state.data} now={now} addDate={addDate} focusKey={focusKey} onSelect={setEditing} onProfile={() => go('perfil')} />}
          {screen === 'stats' && <ProgressScreen data={state.data} now={now} />}
          {screen === 'cal' && <CalendarScreen data={state.data} now={now} onSelect={setEditing} onAddOn={addOn} />}
          {screen === 'perfil' && <ProfileScreen data={state.data} />}
          {editing && <EditTransactionSheet transaction={editing} onClose={() => setEditing(null)} />}
        </>
      )}
      <TabBar current={screen} />
    </ToastProvider>
  );
}
