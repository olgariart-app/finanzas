// Perfil: tu nombre y foto arriba y tres bloques de opciones (perfil personal,
// personalización, datos y soporte). Cada opción abre su ventana (screens/profile/).
import { useState } from 'react';
import { allocationTotal } from '../../core/categories';
import type { LiveState } from '../../data';
import { Avatar } from '../components/Brand';
import { ScreenHeader } from '../components/Display';
import { MenuList } from '../components/MenuList';
import { useI18n, usePreferences } from '../i18n';
import { AppearancePage } from './profile/AppearancePage';
import { BudgetPage } from './profile/BudgetPage';
import { CategoriesPage } from './profile/CategoriesPage';
import { DataPage } from './profile/DataPage';
import { FinancePage } from './profile/FinancePage';
import { HelpPage } from './profile/HelpPage';
import { PersonalPage } from './profile/PersonalPage';
import { SavingsPage } from './profile/SavingsPage';

type Page = 'profile' | 'savings' | 'look' | 'categories' | 'budget' | 'finance' | 'data' | 'help';

export function ProfileScreen({ data }: { data: LiveState }) {
  const i18n = useI18n();
  const { t } = i18n;
  const prefs = usePreferences();
  const p = data.profile;
  const [page, setPage] = useState<Page | null>(null);
  const open = (id: string) => setPage(id as Page);
  const close = () => setPage(null);
  const total = allocationTotal(p.allocation, p.categories);
  const themeName = t(prefs.theme === 'light' ? 'profile.light' : prefs.theme === 'dark' ? 'profile.dark' : 'profile.auto');

  return (
    <main className="screen">
      <ScreenHeader kicker={t('profile.kicker')} title={t('profile.title')} />
      <button className="card profile-card" onClick={() => setPage('profile')}>
        <Avatar name={p.name} src={p.avatar} className="avatar-lg" />
        <span className="acc-text">
          <b>{p.name.trim() || t('profile.sectionProfileSub')}</b>
          <small>{t('profile.cardSub')}</small>
        </span>
      </button>

      <h2 className="menu-group">{t('profile.groupPersonal')}</h2>
      <MenuList
        label={t('profile.groupPersonal')}
        onOpen={open}
        items={[
          { id: 'profile', icon: 'user-round', title: t('profile.sectionProfile'), summary: t('profile.sectionProfileHint') },
          { id: 'savings', icon: 'piggy-bank', title: t('profile.savingsTitle'), summary: p.savingsBalance !== null ? i18n.euros(p.savingsBalance) : t('profile.savingsSub') },
        ]}
      />
      <h2 className="menu-group">{t('profile.groupCustom')}</h2>
      <MenuList
        label={t('profile.groupCustom')}
        onOpen={open}
        items={[
          { id: 'look', icon: 'palette', title: t('profile.sectionLook'), summary: `${themeName} · ${i18n.lang.toUpperCase()}` },
          { id: 'categories', icon: 'tag', title: t('cats.title'), summary: t('cats.menuSub', { n: p.categories.length }) },
          { id: 'budget', icon: 'chart-pie', title: t('profile.allocTitle'), summary: total === 100 ? t('profile.sectionBudgetSub') : t('budget.menuOff', { pct: i18n.percent(total / 100) }) },
          { id: 'finance', icon: 'coins', title: t('finance.title'), summary: `${p.currency} · ${p.monthStartDay === 1 ? t('finance.monthStartNatural') : t('finance.monthStartDay', { day: p.monthStartDay })}` },
        ]}
      />
      <h2 className="menu-group">{t('profile.groupData')}</h2>
      <MenuList
        label={t('profile.groupData')}
        onOpen={open}
        items={[
          { id: 'data', icon: 'database', title: t('profile.dataTitle'), summary: t('profile.sectionDataSub') },
          { id: 'help', icon: 'circle-help', title: t('help.title'), summary: t('help.menuSub') },
        ]}
      />
      <p className="version">{t('profile.version', { version: __APP_VERSION__ })}</p>

      {page === 'profile' && <PersonalPage data={data} onClose={close} />}
      {page === 'savings' && <SavingsPage current={p.savingsBalance} date={p.savingsBalanceDate} onClose={close} />}
      {page === 'look' && <AppearancePage onClose={close} />}
      {page === 'categories' && <CategoriesPage data={data} onClose={close} />}
      {page === 'budget' && <BudgetPage data={data} onClose={close} />}
      {page === 'finance' && <FinancePage data={data} onClose={close} />}
      {page === 'data' && <DataPage data={data} onClose={close} />}
      {page === 'help' && <HelpPage onClose={close} />}
    </main>
  );
}
