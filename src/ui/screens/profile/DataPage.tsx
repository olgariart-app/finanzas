// «Tus datos»: copia completa (JSON), recuperar una copia (sustituir o combinar), exportar
// movimientos y objetivos a CSV, informes PDF mensual y anual, y borrar todo.
import { useState } from 'react';
import { goalsToCsv, transactionsToCsv } from '../../../core/csv';
import { financialMonthOf, toISODate } from '../../../core/dates';
import { withContributions } from '../../../core/goals';
import { monthReport, yearReport } from '../../../core/report';
import { exportBackup, wipeDatabase, type LiveState } from '../../../data';
import { clearAllPreferences } from '../../../platform/preferences';
import { shareOrDownload } from '../../../platform/files';
import { Card } from '../../components/Display';
import { useToast } from '../../components/Feedback';
import { Icon } from '../../components/Icon';
import { Sheet } from '../../components/Sheet';
import type { ExcelText } from '../../reports/excel';
import { SubPage } from '../../components/SubPage';
import { useI18n, usePreferences } from '../../i18n';
import { ImportSheet } from '../ImportSheet';
import type { ReportText } from '../../reports/pdf';

export function DataPage({ data, onClose }: { data: LiveState; onClose: () => void }) {
  const i18n = useI18n();
  const { t } = i18n;
  const toast = useToast();
  const prefs = usePreferences();
  const [sheet, setSheet] = useState<'import' | 'reset' | null>(null);
  const now = new Date();
  const cur = financialMonthOf(toISODate(now), data.profile.monthStartDay);
  const [month, setMonth] = useState(`${cur.year}-${cur.month}`);
  const [year, setYear] = useState(cur.year);
  const [busy, setBusy] = useState(false);
  const years = [...new Set([cur.year, ...data.transactions.map((x) => Number(x.date.slice(0, 4)))])].sort((a, b) => b - a);
  const started = (x: { y: number; m: number }) => x.y * 12 + x.m <= cur.year * 12 + cur.month;
  const months = years.flatMap((y) => Array.from({ length: 12 }, (_, m) => ({ y, m })).filter(started)).sort((a, b) => b.y - a.y || b.m - a.m);

  const exportFile = async () => {
    const b = await exportBackup();
    const r = await shareOrDownload(b.fileName, b.text);
    if (r !== 'cancelado') toast(t('profile.backupDone', { n: b.transactions }));
  };
  const exportCsv = async () => {
    const csv = transactionsToCsv(data.transactions, {
      headers: [t('csv.date'), t('csv.type'), t('csv.category'), t('csv.subcategory'), t('csv.description'), t('csv.amount')],
      type: (x) => t(`type.${x}`),
      category: i18n.category,
      subcategory: i18n.sub,
      decimalSeparator: i18n.decimalSeparator,
    });
    const r = await shareOrDownload('finanzas-movimientos.csv', csv, 'text/csv');
    if (r !== 'cancelado') toast(t('profile.csvDone'));
  };
  const exportGoalsCsv = async () => {
    const csv = goalsToCsv(withContributions(data.goals, data.transactions), {
      headers: [t('goalsCsv.name'), t('goalsCsv.saved'), t('goalsCsv.target'), t('goalsCsv.progress'), t('goalsCsv.date'), t('goalsCsv.status'), t('goalsCsv.finishedAt')],
      status: (f) => t(f ? 'goalsCsv.finished' : 'goalsCsv.active'),
      decimalSeparator: i18n.decimalSeparator,
    });
    const r = await shareOrDownload('finanzas-objetivos.csv', csv, 'text/csv');
    if (r !== 'cancelado') toast(t('profile.csvDone'));
  };
  const text: ReportText = {
    t: (k, p) => t(k as never, p),
    euros: i18n.euros,
    percent: i18n.percent,
    category: i18n.category,
    categoryColor: i18n.categoryColor,
    description: i18n.description,
    shortDate: i18n.shortDate,
    fullDate: i18n.fullDate,
    monthYear: i18n.monthYear,
    monthShort: i18n.monthShort,
    appVersion: __APP_VERSION__,
    today: i18n.fullDate(toISODate(now)),
    dark: prefs.resolvedTheme === 'dark', // el informe usa el tema de la app
  };
  /** Textos y formatos para el Excel (moneda y fecha según las preferencias financieras). */
  const excelText = (): ExcelText => {
    const cur = data.profile.currency;
    const moneyFmt = cur === 'EUR' ? '#,##0.00 "€"' : cur === 'CHF' ? '#,##0.00 "CHF"' : cur === 'GBP' ? '"£"#,##0.00' : '"$"#,##0.00';
    const df = data.profile.dateFormat;
    const dateFmt = df === 'mdy' ? 'mm/dd/yyyy' : df === 'ymd' ? 'yyyy-mm-dd' : 'dd/mm/yyyy';
    return { t: (k, p) => t(k as never, p), category: i18n.category, categoryColor: i18n.categoryColor, sub: i18n.sub, description: i18n.description, monthYear: i18n.monthYear, monthShort: i18n.monthShort, fullDate: i18n.fullDate, moneyFmt, dateFmt, appVersion: __APP_VERSION__, today: i18n.fullDate(toISODate(now)) };
  };
  /** Informe en Excel con la misma línea que el PDF (se genera en el dispositivo). */
  const excel = async (kind: 'month' | 'year') => {
    setBusy(true);
    try {
      const { excelReport } = await import('../../reports/excel');
      const type = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
      if (kind === 'month') {
        const [y, m] = month.split('-').map(Number);
        const bytes = excelReport(monthReport(data, y, m, now), 'month', excelText());
        await shareOrDownload(`finanzas-informe-${y}-${String(m + 1).padStart(2, '0')}.xlsx`, new Blob([bytes as BlobPart], { type }), type);
      } else {
        const bytes = excelReport(yearReport(data, year, now), 'year', excelText());
        await shareOrDownload(`finanzas-informe-${year}.xlsx`, new Blob([bytes as BlobPart], { type }), type);
      }
      toast(t('report.done'));
    } catch {
      toast(t('report.error'));
    } finally {
      setBusy(false);
    }
  };
  const report = async (kind: 'month' | 'year') => {
    setBusy(true);
    try {
      const pdf = await import('../../reports/pdf');
      if (kind === 'month') {
        const [y, m] = month.split('-').map(Number);
        const blob = await pdf.monthPdf(monthReport(data, y, m, now), text);
        await shareOrDownload(`finanzas-informe-${y}-${String(m + 1).padStart(2, '0')}.pdf`, blob, 'application/pdf');
      } else {
        const blob = await pdf.yearPdf(yearReport(data, year, now), text);
        await shareOrDownload(`finanzas-informe-${year}.pdf`, blob, 'application/pdf');
      }
      toast(t('report.done'));
    } catch {
      toast(t('report.error'));
    } finally {
      setBusy(false);
    }
  };
  /**
   * «Borrar todo» (0.14): elimina absolutamente todo (base de datos completa y preferencias
   * del dispositivo) y recarga la app, que se abre como recién instalada. No se puede deshacer:
   * por eso se pide confirmación escribiendo una palabra.
   */
  const reset = async () => {
    await wipeDatabase();
    clearAllPreferences();
    location.replace(location.pathname);
  };

  return (
    <SubPage title={t('profile.dataTitle')} onClose={onClose}>
      <div className="stack">
        <Card title={t('data.reportsTitle')} subtitle={t('data.reportsSub')}>
          <label className="field-label" htmlFor="report-month" style={{ marginTop: 0 }}>{t('data.monthly')}</label>
          <div className="chip-input">
            <select className="field" id="report-month" value={month} onChange={(e) => setMonth(e.target.value)}>
              {months.map(({ y, m }) => (
                <option key={`${y}-${m}`} value={`${y}-${m}`}>{i18n.monthYear(y, m)}</option>
              ))}
            </select>
            <button className="btn btn-brand" disabled={busy} onClick={() => void report('month')}>
              <Icon name="file-text" size={17} /> {t('data.pdf')}
            </button>
            <button className="btn btn-brand" disabled={busy} aria-label={t('data.excelAria')} onClick={() => void excel('month')}>
              <Icon name="layers" size={17} /> {t('data.excel')}
            </button>
          </div>
          <label className="field-label" htmlFor="report-year">{t('data.yearly')}</label>
          <div className="chip-input">
            <select className="field" id="report-year" value={year} onChange={(e) => setYear(Number(e.target.value))}>
              {years.map((y) => (
                <option key={y} value={y}>{y}</option>
              ))}
            </select>
            <button className="btn btn-brand" disabled={busy} onClick={() => void report('year')}>
              <Icon name="file-text" size={17} /> {t('data.pdf')}
            </button>
            <button className="btn btn-brand" disabled={busy} aria-label={t('data.excelAria')} onClick={() => void excel('year')}>
              <Icon name="layers" size={17} /> {t('data.excel')}
            </button>
          </div>
          <p className="card-sub">{t('data.reportsNote')}</p>
        </Card>

        <Card title={t('data.backupTitle')} subtitle={data.lastBackupAt ? t('profile.dataLast', { date: i18n.longDate(data.lastBackupAt.slice(0, 10)) }) : t('profile.dataNone')}>
          <div className="btn-grid">
            <button className="btn" onClick={() => void exportFile()}><Icon name="share" size={18} /><span>{t('profile.export')}</span></button>
            <button className="btn" onClick={() => setSheet('import')}><Icon name="upload" size={18} /><span>{t('profile.restore')}</span></button>
          </div>
          <p className="card-sub">{t('data.backupNote')}</p>
        </Card>

        <Card title={t('data.exportTitle')} subtitle={t('data.exportSub')}>
          <div className="btn-grid">
            <button className="btn" onClick={() => void exportCsv()}><Icon name="sheet" size={18} /><span>{t('data.csvMovements')}</span></button>
            <button className="btn" onClick={() => void exportGoalsCsv()}><Icon name="target" size={18} /><span>{t('data.csvGoals')}</span></button>
          </div>
        </Card>

        <button className="btn btn-block btn-danger" onClick={() => setSheet('reset')}>
          <Icon name="trash-2" size={18} /> {t('profile.deleteAll')}
        </button>
      </div>
      {sheet === 'import' && <ImportSheet onClose={() => setSheet(null)} />}
      {sheet === 'reset' && <WipeSheet onBackup={() => void exportFile()} onConfirm={() => void reset()} onClose={() => setSheet(null)} />}
    </SubPage>
  );
}

/**
 * Confirmación de «Borrar todo»: dice qué se borra, ofrece guardar antes una copia y pide escribir
 * una palabra para activar el botón (no se puede deshacer).
 */
function WipeSheet({ onBackup, onConfirm, onClose }: { onBackup: () => void; onConfirm: () => void; onClose: () => void }) {
  const { t } = useI18n();
  const [typed, setTyped] = useState('');
  const word = t('wipe.word');
  const ok = typed.trim().toLocaleUpperCase() === word.toLocaleUpperCase();
  return (
    <Sheet title={t('profile.resetTitle')} subtitle={t('wipe.sub')} onClose={onClose}>
      <ul className="wipe-list">
        <li>{t('wipe.item1')}</li>
        <li>{t('wipe.item2')}</li>
        <li>{t('wipe.item3')}</li>
        <li>{t('wipe.item4')}</li>
        <li>{t('wipe.item5')}</li>
      </ul>
      <button className="btn btn-block" onClick={onBackup}>
        <Icon name="download" size={17} /> {t('wipe.backupFirst')}
      </button>
      <label className="field-label" htmlFor="wipe-word">{t('wipe.typeToConfirm', { word })}</label>
      <input className="field" id="wipe-word" autoComplete="off" autoCapitalize="characters" value={typed} onChange={(e) => setTyped(e.target.value)} />
      <div className="sheet-actions">
        <button className="btn" onClick={onClose}>{t('common.cancel')}</button>
        <button className="btn btn-primary btn-danger-solid" disabled={!ok} onClick={onConfirm}>{t('profile.deleteAll')}</button>
      </div>
    </Sheet>
  );
}
