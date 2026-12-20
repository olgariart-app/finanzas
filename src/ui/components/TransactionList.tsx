import type { Transaction } from '../../core/types';
import { shortDate, signedEuros } from '../format';
import { CategoryIcon } from './CategoryIcon';

export function TransactionList({ items, onSelect, empty }: { items: Transaction[]; onSelect: (t: Transaction) => void; empty: string }) {
  if (!items.length) return <p className="empty">{empty}</p>;
  return (
    <div className="tx-list">
      {items.map((t) => (
        <button key={t.id} className="tx" onClick={() => onSelect(t)}>
          <CategoryIcon id={t.categoryId} />
          <span className="tx-text">
            <b>
              {t.description || t.subcategory}
              {t.recurringId && <span className="badge-fixed">fijo</span>}
            </b>
            <span>
              {t.subcategory} · {shortDate(t.date)}
            </span>
          </span>
          <span className={`tx-amount num ${t.type === 'ingreso' ? 'pos' : ''}`}>{signedEuros(t.amount, t.type)}</span>
        </button>
      ))}
    </div>
  );
}
