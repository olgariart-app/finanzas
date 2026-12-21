// Restaurar una copia: elegir archivo o pegar el texto, revisar el resumen y confirmar.
import { useState } from 'react';
import { applyImport, previewImport, undoLastChange, type ImportPreview } from '../../data';
import { pickTextFile } from '../../platform/files';
import { Sheet } from '../components/Sheet';
import { Icon } from '../components/Icon';
import { useToast } from '../components/Feedback';
import { useI18n } from '../i18n';

export function ImportSheet({ onClose }: { onClose: () => void }) {
  const i18n = useI18n();
  const { t } = i18n;
  const toast = useToast();
  const [text, setText] = useState('');
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [mode, setMode] = useState<'replace' | 'merge'>('replace');

  const check = async (x: string) => setPreview(await previewImport(x));
  const pick = async () => {
    const f = await pickTextFile();
    if (f) await check(f.text);
  };
  const apply = async () => {
    if (!preview?.ok) return;
    const added = await applyImport(preview, new Date(), mode);
    onClose();
    toast(mode === 'merge' ? t('import.merged', { n: added.transactions }) : t('import.restored', { n: preview.summary.transactions }), { label: t('common.undo'), run: () => void undoLastChange() });
  };

  if (preview?.ok) {
    const s = preview.summary;
    return (
      <Sheet title={t('import.confirmTitle')} subtitle={t('import.confirmSub')} onClose={onClose}>
        <ul className="steps">
          <li>
            {i18n.rich('import.count', { n: s.transactions })} {s.sampleTransactions ? t('import.samples', { n: s.sampleTransactions }) : ''}
          </li>
          {s.recurring > 0 && <li>{t('import.fixed', { n: s.recurring })}</li>}
          {s.goals > 0 && <li>{t('import.goals', { n: s.goals })}</li>}
          {s.firstDate && s.lastDate && <li>{t('import.range', { from: i18n.fullDate(s.firstDate), to: i18n.fullDate(s.lastDate) })}</li>}
          {s.fromLegacy && <li>{t('import.legacy')}</li>}
        </ul>
        <p className="field-label">{t('import.mode')}</p>
        <div className="choice-list" role="radiogroup" aria-label={t('import.mode')}>
          {(['replace', 'merge'] as const).map((m) => (
            <button key={m} role="radio" aria-checked={mode === m} className="choice-row choice-radio" onClick={() => setMode(m)}>
              <i className="radio" aria-hidden="true" />
              <span>
                <b>{t(m === 'replace' ? 'import.replace' : 'import.merge')}</b>
                <small>{t(m === 'replace' ? 'import.replaceHint' : 'import.mergeHint')}</small>
              </span>
            </button>
          ))}
        </div>
        <div className="sheet-actions">
          <button className="btn" onClick={onClose}>{t('common.cancel')}</button>
          <button className="btn btn-primary" onClick={() => void apply()}>{t('common.restore')}</button>
        </div>
      </Sheet>
    );
  }

  return (
    <Sheet title={t('import.title')} subtitle={t('import.sub')} onClose={onClose}>
      <button className="btn btn-block" onClick={() => void pick()}>
        <Icon name="upload" size={18} /> {t('import.pick')}
      </button>
      <label className="field-label" htmlFor="import-text">{t('import.paste')}</label>
      <textarea className="field" id="import-text" placeholder="{ … }" value={text} onChange={(e) => setText(e.target.value)} />
      {preview && !preview.ok && <p className="error">{t(`backupError.${preview.error}`)}</p>}
      <div className="sheet-actions">
        <button className="btn" onClick={onClose}>{t('common.cancel')}</button>
        <button className="btn btn-primary" disabled={!text.trim()} onClick={() => void check(text)}>{t('common.check')}</button>
      </div>
    </Sheet>
  );
}
