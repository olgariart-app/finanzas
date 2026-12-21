// Estructura de la app: preferencias (tema, idioma y fondo), datos, pestañas con navegación
// lateral, fondo ambiental y paneles globales.
import { useEffect, useMemo, useState } from 'react';
import { toISODate } from '../core/dates';
import { emptyFilter, type TxFilter } from '../core/search';
import type { ISODate, Transaction } from '../core/types';
import { requestPersistentStorage } from '../platform/files';
import { Ambient } from './components/Ambient';
import { ToastProvider } from './components/Feedback';
import { Icon } from './components/Icon';
import { Pager } from './components/Pager';
import { TabBar } from './components/TabBar';
import { useAppData } from './hooks/useAppData';
import { useRoute, type Screen } from './hooks/useRoute';
import { useNow } from './hooks/useToday';
import { PreferencesProvider, useI18n, useSyncCatalog, type Catalog } from './i18n';
import { DEFAULT_PROFILE } from '../core/profile';
import { AddSheet } from './screens/AddSheet';
import { CalendarScreen } from './screens/CalendarScreen';
import { EditTransactionSheet } from './screens/EditTransactionSheet';
import { GoalsScreen } from './screens/GoalsScreen';
import { HomeScreen } from './screens/HomeScreen';
import { ProfileScreen } from './screens/ProfileScreen';
import { ProgressScreen } from './screens/ProgressScreen';
import { SearchPage } from './screens/SearchPage';

export function App() {
  return (
    <PreferencesProvider>
      <ToastProvider>
        <Shell />
      </ToastProvider>
    </PreferencesProvider>
  );
}

function Shell() {
  const { t } = useI18n();
  const state = useAppData();
  const [screen, go] = useRoute();
  const [visible, setVisible] = useState<Screen>(screen);
  const now = useNow();
  const [editing, setEditing] = useState<Transaction | null>(null);
  const [adding, setAdding] = useState<{ date: ISODate; fixed: boolean } | null>(null);
  const [search, setSearch] = useState<TxFilter | null>(null);
  const openSearch = (patch: Partial<TxFilter> = {}) => setSearch({ ...emptyFilter(now, state.status === 'listo' ? state.data.profile.monthStartDay : 1), ...patch });
  useEffect(() => void requestPersistentStorage().catch(() => undefined), []);
  useEffect(() => setVisible(screen), [screen]);
  // Categorías, moneda y formatos del perfil para todos los textos y cifras.
  const profile = state.status === 'listo' ? state.data.profile : DEFAULT_PROFILE;
  const catalog = useMemo<Catalog>(
    () => ({ categories: profile.categories, currency: profile.currency, dateFormat: profile.dateFormat, weekStartsOn: profile.weekStartsOn }),
    [profile.categories, profile.currency, profile.dateFormat, profile.weekStartsOn],
  );
  useSyncCatalog(catalog);

  if (state.status !== 'listo') {
    return (
      <>
        <Ambient screen={visible} />
        <main className="screen" aria-busy={state.status === 'cargando'}>
          {state.status === 'error' && <p className="empty">{t('app.loadError')}</p>}
        </main>
      </>
    );
  }
  const data = state.data;
  return (
    <>
      <Ambient screen={visible} />
      <Pager
        screen={screen}
        onVisible={setVisible}
        onSettle={(s) => s !== screen && go(s)}
        panels={{
          home: <HomeScreen data={data} now={now} onSelect={setEditing} onProfile={() => go('perfil')} onSearch={() => openSearch()} onAddFixed={() => setAdding({ date: toISODate(new Date()), fixed: true })} />,
          stats: <ProgressScreen data={data} now={now} onSeeTransactions={openSearch} />,
          ahorro: <GoalsScreen data={data} now={now} onSelect={setEditing} onProfile={() => go('perfil')} />,
          cal: <CalendarScreen data={data} now={now} onSelect={setEditing} onAdd={(date) => setAdding({ date, fixed: false })} onSeeMonth={(year, month) => openSearch({ period: { kind: 'month', year, month } })} />,
          perfil: <ProfileScreen data={data} />,
        }}
      />
      {search && <SearchPage data={data} now={now} initial={search} onSelect={setEditing} onClose={() => setSearch(null)} />}
      {editing && <EditTransactionSheet transaction={editing} profile={data.profile} goals={data.goals} onClose={() => setEditing(null)} />}
      {adding && <AddSheet profile={data.profile} goals={data.goals} initialDate={adding.date} initialFixed={adding.fixed} onClose={() => setAdding(null)} />}
      {/* El botón + para añadir movimientos solo está en Inicio. */}
      {visible === 'home' && !adding && !editing && (
        <button className="fab" aria-label={t('fab.add')} onClick={() => setAdding({ date: toISODate(new Date()), fixed: false })}>
          <Icon name="plus" size={30} strokeWidth={2.2} />
        </button>
      )}
      <TabBar current={visible} onSelect={go} />
    </>
  );
}
