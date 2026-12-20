// Perfil: nombre, ingreso previsto, objetivo, reparto del presupuesto, copias e instalación.
import { useEffect, useState } from 'react';
import { ALLOCATION_PRESETS, BUCKETS, INCOME_CATEGORY, allocationTotal } from '../../core/categories';
import { transactionsToCsv } from '../../core/csv';
import { parseAmount } from '../../core/money';
import { MAX_NAME } from '../../core/profile';
import type { BucketId, CategoryId } from '../../core/types';
import { deleteAllTransactions, exportBackup, removeCustomSubcategory, resumeRecurring, stopRecurring, undoLastChange, updateProfile, addCustomSubcategory, type LiveState } from '../../data';
import { CategoryIcon } from '../components/CategoryIcon';
import { shareOrDownload } from '../../platform/files';
import { CATEGORY_COLOR } from '../../styles/palette';
import { Avatar } from '../components/Brand';
import { Card, ScreenHeader } from '../components/Display';
import { Icon } from '../components/Icon';
import { ConfirmSheet } from '../components/Sheet';
import { useToast } from '../components/Feedback';
import { centsToInput, euros, longDate } from '../format';
import { ImportSheet } from './ImportSheet';

const MAX_PCT = 80;

export function ProfileScreen({ data }: { data: LiveState }) {
  const toast = useToast();
  const p = data.profile;
  const [name, setName] = useState(p.name);
  const [income, setIncome] = useState(centsToInput(p.monthlyIncome));
  const [goal, setGoal] = useState(centsToInput(p.annualSavingsGoal));
  const [sheet, setSheet] = useState<'import' | 'reset' | null>(null);
  useEffect(() => setName(p.name), [p.name]);

  const saveMoney = async (field: 'monthlyIncome' | 'annualSavingsGoal', text: string) => {
    const v = parseAmount(text);
    if (v === null || v < 0) return toast('Cantidad no válida');
    await updateProfile({ [field]: v });
    toast('Guardado');
  };
  const setPct = (id: BucketId, v: number) => void updateProfile({ allocation: { ...p.allocation, [id]: v } });
  const total = allocationTotal(p.allocation);

  const exportFile = async () => {
    const b = await exportBackup();
    const r = await shareOrDownload(b.fileName, b.text);
    if (r !== 'cancelado') toast(`Copia con ${b.transactions} movimientos`);
  };
  const exportCsv = async () => {
    const r = await shareOrDownload('finanzas-movimientos.csv', transactionsToCsv(data.transactions), 'text/csv');
    if (r !== 'cancelado') toast('CSV listo para tu Excel');
  };
  const rules = data.recurring.filter((r) => r.active);
  const stop = async (id: string) => {
    await stopRecurring(id);
    toast('Ya no se repetirá', { label: 'Deshacer', run: () => void resumeRecurring(id) });
  };
  const customGroups = [...BUCKETS, INCOME_CATEGORY].map((g) => ({ id: g.id as CategoryId, name: g.name, items: p.customSubcategories[g.id as CategoryId] ?? [] })).filter((g) => g.items.length);
  const removeSub = async (id: CategoryId, name: string) => {
    await removeCustomSubcategory(id, name);
    toast(`«${name}» quitada`, { label: 'Deshacer', run: () => void addCustomSubcategory(id, name) });
  };

  const reset = async () => {
    await deleteAllTransactions();
    toast('Todo borrado', { label: 'Deshacer', run: () => void undoLastChange() });
  };

  return (
    <main className="screen">
      <ScreenHeader kicker="Ajustes" title="Perfil" />
      <div className="stack">
        <Card>
          <div className="profile-row">
            <Avatar name={name} />
            <div style={{ flex: 1 }}>
              <label className="field-label" htmlFor="name" style={{ marginTop: 0 }}>Tu nombre</label>
              <input className="field" id="name" placeholder="Nombre" maxLength={MAX_NAME} value={name} onChange={(e) => { setName(e.target.value); void updateProfile({ name: e.target.value }); }} />
            </div>
          </div>
          <div className="field-pair">
            <div>
              <label className="field-label" htmlFor="income">Ingreso al mes</label>
              <input className="field num" id="income" inputMode="decimal" value={income} onChange={(e) => setIncome(e.target.value)} onBlur={() => void saveMoney('monthlyIncome', income)} />
            </div>
            <div>
              <label className="field-label" htmlFor="goal">Meta de ahorro anual</label>
              <input className="field num" id="goal" inputMode="decimal" value={goal} onChange={(e) => setGoal(e.target.value)} onBlur={() => void saveMoney('annualSavingsGoal', goal)} />
            </div>
          </div>
        </Card>

        <Card title="Reparto del presupuesto" subtitle="Qué % de tus ingresos va a cada categoría.">
          {BUCKETS.map((b) => (
            <div className="slider" key={b.id}>
              <div>
                <div className="bar-row-head">
                  <b><i className="dot" style={{ background: CATEGORY_COLOR[b.id] }} />{b.name}</b>
                </div>
                <div className="slider-control">
                  <div className="bar"><i style={{ width: `${(p.allocation[b.id] / MAX_PCT) * 100}%`, background: CATEGORY_COLOR[b.id] }} /></div>
                  <input type="range" id={`pct-${b.id}`} min={0} max={MAX_PCT} step={5} value={p.allocation[b.id]} aria-label={b.name} onChange={(e) => setPct(b.id, Number(e.target.value))} />
                </div>
              </div>
              <output className="num" htmlFor={`pct-${b.id}`}>{p.allocation[b.id]} %</output>
            </div>
          ))}
          <div className="total-line num" style={total === 100 ? undefined : { color: 'var(--terracotta-text)' }}>
            <span>Total</span>
            <span>{total} % {total === 100 ? '' : total > 100 ? '· te pasas' : '· falta repartir'}</span>
          </div>
          <div className="chips">
            <button className="chip" onClick={() => void updateProfile({ allocation: ALLOCATION_PRESETS.excel })}>40 · 20 · 10 · 10 · 10 · 10</button>
            <button className="chip" onClick={() => void updateProfile({ allocation: ALLOCATION_PRESETS.regla503020 })}>Regla 50 · 30 · 20</button>
          </div>
        </Card>

        <Card title="Ingresos y gastos fijos" subtitle={rules.length ? 'Se apuntan solos cada mes.' : 'Marca «Fijo cada mes» al añadir un movimiento (por ejemplo, el salario o el alquiler).'}>
          {rules.length > 0 && (
            <div className="tx-list">
              {rules.map((r) => (
                <div className="rule" key={r.id}>
                  <CategoryIcon id={r.categoryId} />
                  <span className="rule-text">
                    <b>{r.description || r.subcategory}</b>
                    <span className="num">
                      {r.type === 'ingreso' ? '+' : '−'}
                      {euros(r.amount, true)} · cada mes, día {r.dayOfMonth}
                    </span>
                  </span>
                  <button className="btn" onClick={() => void stop(r.id)}>Parar</button>
                </div>
              ))}
            </div>
          )}
        </Card>

        {customGroups.length > 0 && (
          <Card title="Tus subcategorías" subtitle="Las que has añadido. Quitarlas no cambia los movimientos que ya las usan.">
            {customGroups.map((g) => (
              <div key={g.id} style={{ marginBottom: 12 }}>
                <p className="label" style={{ marginBottom: 6 }}>{g.name}</p>
                <div className="chips">
                  {g.items.map((n) => (
                    <span key={n} className="chip chip-removable">
                      {n}
                      <button aria-label={`Quitar ${n}`} onClick={() => void removeSub(g.id, n)}><Icon name="x" size={14} /></button>
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </Card>
        )}

        <Card title="Tus datos" subtitle={`Se guardan solo en este iPhone. ${data.lastBackupAt ? `Última copia: ${longDate(data.lastBackupAt.slice(0, 10))}.` : 'Aún no has hecho ninguna copia.'}`}>
          <div className="btn-grid">
            <button className="btn" onClick={() => void exportFile()}><Icon name="share" size={18} />Exportar copia</button>
            <button className="btn" onClick={() => setSheet('import')}><Icon name="upload" size={18} />Restaurar</button>
            <button className="btn" onClick={() => void exportCsv()}><Icon name="sheet" size={18} />Exportar CSV</button>
            <button className="btn btn-danger" onClick={() => setSheet('reset')}><Icon name="trash-2" size={18} />Borrar todo</button>
          </div>
        </Card>

        <Card title="Instalar en el iPhone">
          <ol className="steps">
            <li>Abre esta página en <b>Safari</b>.</li>
            <li>Pulsa <b>Compartir</b> (cuadrado con flecha).</li>
            <li>Elige <b>Añadir a pantalla de inicio</b>.</li>
          </ol>
        </Card>
        <p className="version">Versión {__APP_VERSION__}</p>
      </div>

      {sheet === 'import' && <ImportSheet onClose={() => setSheet(null)} />}
      {sheet === 'reset' && (
        <ConfirmSheet title="¿Borrar todo?" text="Se eliminarán todos tus movimientos de este dispositivo. Podrás deshacerlo justo después." confirmLabel="Borrar todo" onConfirm={() => void reset()} onClose={() => setSheet(null)} />
      )}
    </main>
  );
}
