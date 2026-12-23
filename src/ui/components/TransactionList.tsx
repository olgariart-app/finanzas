import type { Transaction } from '../../core/types';
import { useI18n } from '../i18n';
import { CategoryIcon } from './CategoryIcon';

export function TransactionList({ items, onSelect, empty }: { items: Transaction[]; onSelect: (t: Transaction) => void; empty: string }) {
  const i18n = useI18n();
  if (!items.length) return <p className="empty">{empty}</p>;
  return (
    <div className="tx-list">
      {items.map((t) => (
        <button key={t.id} className="tx" onClick={() => onSelect(t)}>
          <CategoryIcon id={t.categoryId} />
          <span className="tx-text">
            <b>
              {i18n.description(t)}
              {t.recurringId && <span className="badge-fixed">{i18n.t('fixed.badge')}</span>}
            </b>
            <span>
              {i18n.sub(t.subcategory)} · {i18n.shortDate(t.date)}
              {t.confirmedLate && <span className="tag tag-late">{i18n.t(t.type === 'ingreso' ? 'tx.receivedLate' : 'tx.paidLate', { date: i18n.shortDate(t.confirmedLate) })}</span>}
            </span>
          </span>
          <span className={`tx-amount num ${t.type === 'ingreso' ? 'pos' : 'neg'}`}>{i18n.signedEuros(t.amount, t.type)}</span>
        </button>
      ))}
    </div>
  );
}
