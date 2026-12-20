// Restaurar una copia: elegir archivo o pegar el texto, revisar el resumen y confirmar.
import { useState } from 'react';
import { applyImport, previewImport, undoLastChange, type ImportPreview } from '../../data';
import { pickTextFile } from '../../platform/files';
import { Sheet } from '../components/Sheet';
import { Icon } from '../components/Icon';
import { useToast } from '../components/Feedback';
import { longDate } from '../format';

export function ImportSheet({ onClose }: { onClose: () => void }) {
  const toast = useToast();
  const [text, setText] = useState('');
  const [preview, setPreview] = useState<ImportPreview | null>(null);

  const check = async (t: string) => setPreview(await previewImport(t));
  const pick = async () => {
    const f = await pickTextFile();
    if (f) await check(f.text);
  };
  const apply = async () => {
    if (!preview?.ok) return;
    await applyImport(preview);
    onClose();
    toast(`${preview.summary.transactions} movimientos restaurados`, { label: 'Deshacer', run: () => void undoLastChange() });
  };

  if (preview?.ok) {
    const s = preview.summary;
    return (
      <Sheet title="¿Restaurar esta copia?" subtitle="Sustituirá los datos actuales. Antes se guarda un punto de restauración para poder deshacerlo." onClose={onClose}>
        <ul className="steps">
          <li><b>{s.transactions}</b> movimientos{s.sampleTransactions ? ` (${s.sampleTransactions} de ejemplo)` : ''}</li>
          {s.firstDate && s.lastDate && <li>Del {longDate(s.firstDate)} de {s.firstDate.slice(0, 4)} al {longDate(s.lastDate)} de {s.lastDate.slice(0, 4)}</li>}
          {s.fromLegacy && <li>Copia de la primera versión de la app</li>}
        </ul>
        <div className="sheet-actions">
          <button className="btn" onClick={onClose}>Cancelar</button>
          <button className="btn btn-primary" onClick={() => void apply()}>Restaurar</button>
        </div>
      </Sheet>
    );
  }

  return (
    <Sheet title="Restaurar copia" subtitle="Elige el archivo de la copia o pega su texto (también el de «Copiar copia» de la primera versión)." onClose={onClose}>
      <button className="btn btn-block" onClick={() => void pick()}>
        <Icon name="upload" size={18} /> Elegir archivo
      </button>
      <label className="field-label" htmlFor="import-text">O pega el texto</label>
      <textarea className="field" id="import-text" placeholder='{"format":"finanzas-backup", …}' value={text} onChange={(e) => setText(e.target.value)} />
      {preview && !preview.ok && <p className="error">{preview.error}</p>}
      <div className="sheet-actions">
        <button className="btn" onClick={onClose}>Cancelar</button>
        <button className="btn btn-primary" disabled={!text.trim()} onClick={() => void check(text)}>Comprobar</button>
      </div>
    </Sheet>
  );
}
