// «Categorías y etiquetas»: crear, renombrar, icono, color, ordenar y borrar categorías de
// gasto e ingreso y gestionar sus subcategorías. Renombrar no cambia los movimientos; borrar
// algo con movimientos pide a dónde pasan (decisión 40).
import { useEffect, useState } from 'react';
import { findCategory, isRequiredCategory, isRequiredSub } from '../../../core/categories';
import {
  CATEGORY_COLORS,
  CATEGORY_ICONS,
  addCategory,
  addSubcategory,
  categoryNameProblem,
  deleteCategory,
  deleteSubcategory,
  moveCategory,
  moveSubcategoryInList,
  moveSubcategoryToIndex,
  moveSubcategoryTo,
  movementsOf,
  renameSubcategory,
  updateCategory,
  type Reassign,
} from '../../../core/categoryEdit';
import type { CategoryDef, CategoryId, TransactionType } from '../../../core/types';
import type { MessageKey } from '../../../i18n';
import { applyCategoryChange, saveCategories, undoLastChange, type LiveState } from '../../../data';
import { CategoryIcon } from '../../components/CategoryIcon';
import { Dialog } from '../../components/Dialog';
import { Card } from '../../components/Display';
import { useToast } from '../../components/Feedback';
import { Icon } from '../../components/Icon';
import type { IconName } from '../../components/iconPaths';
import { SortableList } from '../../components/SortableList';
import { SubPage } from '../../components/SubPage';
import { useI18n } from '../../i18n';

type Props = { data: LiveState; onClose: () => void };

export function CategoriesPage({ data, onClose }: Props) {
  const i18n = useI18n();
  const { t } = i18n;
  const cats = data.profile.categories;
  const [open, setOpen] = useState<CategoryId | null>(null);
  const [creating, setCreating] = useState<TransactionType | null>(null);
  const count = (id: CategoryId) => data.transactions.filter((x) => x.categoryId === id).length;

  const group = (kind: TransactionType) => {
    const list = cats.filter((c) => c.kind === kind);
    return (
      <Card title={t(kind === 'gasto' ? 'cats.expenses' : 'cats.incomes')}>
        <div className="cat-list">
          {list.map((c, i) => (
            <div key={c.id} className="cat-row">
              <button className="cat-open" onClick={() => setOpen(c.id)}>
                <CategoryIcon id={c.id} />
                <span className="tx-text">
                  <b>{i18n.category(c.id)}</b>
                  <span>{t('cats.summary', { subs: c.subcategories.length, n: count(c.id) })}</span>
                </span>
              </button>
              <span className="order-btns">
                <button className="icon-btn icon-btn-sm" disabled={i === 0} aria-label={t('cats.up', { name: i18n.category(c.id) })} onClick={() => void saveCategories(moveCategory(cats, c.id, -1))}>
                  <Icon name="arrow-up" size={16} />
                </button>
                <button className="icon-btn icon-btn-sm" disabled={i === list.length - 1} aria-label={t('cats.down', { name: i18n.category(c.id) })} onClick={() => void saveCategories(moveCategory(cats, c.id, 1))}>
                  <Icon name="arrow-down" size={16} />
                </button>
              </span>
            </div>
          ))}
        </div>
        <button className="btn btn-block" style={{ marginTop: 12 }} onClick={() => setCreating(kind)}>
          <Icon name="plus" size={17} /> {t(kind === 'gasto' ? 'cats.newExpense' : 'cats.newIncome')}
        </button>
      </Card>
    );
  };

  return (
    <SubPage title={t('cats.title')} onClose={onClose}>
      <div className="stack">
        <p className="note" style={{ marginTop: 0 }}>{t('cats.intro')}</p>
        {group('gasto')}
        {group('ingreso')}
      </div>
      {open && findCategory(cats, open) && <CategoryDetail data={data} id={open} onClose={() => setOpen(null)} />}
      {creating && <NewCategoryDialog data={data} kind={creating} onClose={() => setCreating(null)} onCreated={(id) => setOpen(id)} />}
    </SubPage>
  );
}

function NewCategoryDialog({ data, kind, onClose, onCreated }: { data: LiveState; kind: TransactionType; onClose: () => void; onCreated: (id: CategoryId) => void }) {
  const i18n = useI18n();
  const { t } = i18n;
  const [name, setName] = useState('');
  const [icon, setIcon] = useState<string>(kind === 'gasto' ? 'tag' : 'wallet');
  const [color, setColor] = useState<string>(CATEGORY_COLORS[2]);
  const [error, setError] = useState<MessageKey | null>(null);
  const save = async () => {
    const problem = categoryNameProblem(data.profile.categories, name, (c) => i18n.category(c.id));
    if (problem) return setError(`error.${problem}` as MessageKey);
    const id = `c-${crypto.randomUUID().slice(0, 8)}`;
    const r = addCategory(data.profile.categories, data.profile.allocation, { id, kind, name, icon, color });
    await saveCategories(r.categories, r.allocation);
    onClose();
    onCreated(id);
  };
  return (
    <Dialog title={t(kind === 'gasto' ? 'cats.newExpense' : 'cats.newIncome')} onClose={onClose}>
      <label className="field-label" htmlFor="cat-name">{t('cats.name')}</label>
      <input className="field" id="cat-name" maxLength={24} autoComplete="off" value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && void save()} />
      <IconColorPicker icon={icon} color={color} onIcon={setIcon} onColor={setColor} />
      {error && <p className="error">{t(error)}</p>}
      <button className="btn btn-primary btn-block" style={{ marginTop: 16 }} onClick={() => void save()}>{t('cats.create')}</button>
      {kind === 'gasto' && <p className="note" style={{ marginTop: 12 }}>{t('cats.newNote')}</p>}
    </Dialog>
  );
}

function IconColorPicker({ icon, color, onIcon, onColor }: { icon: string; color: string; onIcon: (i: string) => void; onColor: (c: string) => void }) {
  const { t } = useI18n();
  return (
    <>
      <p className="field-label">{t('cats.icon')}</p>
      <div className="icon-grid" role="radiogroup" aria-label={t('cats.icon')}>
        {CATEGORY_ICONS.map((i) => (
          <button key={i} role="radio" aria-checked={icon === i} aria-label={i} className="icon-choice" onClick={() => onIcon(i)}>
            <Icon name={i as IconName} size={19} />
          </button>
        ))}
      </div>
      <p className="field-label">{t('cats.color')}</p>
      <div className="color-grid" role="radiogroup" aria-label={t('cats.color')}>
        {CATEGORY_COLORS.map((c) => (
          <button key={c} role="radio" aria-checked={color === c} aria-label={c} className="color-choice" style={{ background: c }} onClick={() => onColor(c)} />
        ))}
      </div>
    </>
  );
}

/** Detalle de una categoría: nombre, icono, color, subcategorías y borrar. */
function CategoryDetail({ data, id, onClose }: { data: LiveState; id: CategoryId; onClose: () => void }) {
  const i18n = useI18n();
  const { t } = i18n;
  const toast = useToast();
  const cats = data.profile.categories;
  const cat = findCategory(cats, id)!;
  // El nombre sale de la categoría guardada (no del texto traducido, que puede llegar un
  // instante después al crearla).
  const label = cat.name ?? i18n.category(id);
  const [name, setName] = useState(label);
  useEffect(() => setName(label), [label]);
  const [error, setError] = useState<MessageKey | null>(null);
  const [newSub, setNewSub] = useState('');
  const [renaming, setRenaming] = useState<{ key: string; text: string } | null>(null);
  const [moving, setMoving] = useState<string | null>(null);
  const [removing, setRemoving] = useState<{ kind: 'category' } | { kind: 'sub'; key: string } | null>(null);
  const subLabel = (key: string) => cat.subcategories.find((s) => s.key === key)?.name ?? i18n.sub(key);
  const translated = (key: string) => i18n.sub(key);

  const saveName = async () => {
    if (name.trim() === label) return;
    const problem = categoryNameProblem(cats, name, (c) => i18n.category(c.id), id);
    if (problem) return setError(`error.${problem}` as MessageKey);
    setError(null);
    await saveCategories(updateCategory(cats, id, { name: name.trim() }));
    toast(t('common.saved'));
  };
  const resetName = async () => {
    await saveCategories(updateCategory(cats, id, { name: null }));
    setName(t(`category.${id}` as MessageKey));
  };
  const addSub = async () => {
    const r = addSubcategory(cats, id, newSub, translated);
    if (!r.ok) return setError(`error.${r.error}` as MessageKey);
    setError(null);
    setNewSub('');
    await saveCategories(r.categories);
  };
  const rename = async () => {
    if (!renaming) return;
    const r = renameSubcategory(cats, id, renaming.key, renaming.text, translated);
    if (!r.ok) return setError(`error.${r.error}` as MessageKey);
    setError(null);
    setRenaming(null);
    await saveCategories(r.categories);
  };
  const moveTo = async (key: string, to: CategoryId) => {
    const r = moveSubcategoryTo(cats, id, key, to);
    setMoving(null);
    if (!r.ok) return setError(`error.${r.error === 'required' ? 'subRequired' : r.error}` as MessageKey);
    setError(null);
    await saveCategories(r.categories);
    toast(t('cats.moved', { sub: subLabel(key), cat: i18n.category(to) }));
  };

  return (
    <SubPage title={label} onClose={onClose}>
      <div className="stack">
        <Card>
          <label className="field-label" htmlFor="cat-edit-name" style={{ marginTop: 0 }}>{t('cats.name')}</label>
          <input className="field" id="cat-edit-name" maxLength={24} autoComplete="off" value={name} onChange={(e) => setName(e.target.value)} onBlur={() => void saveName()} onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()} />
          {cat.name && cat.id.length <= 3 && (
            <button className="link-btn" onClick={() => void resetName()}>
              <Icon name="rotate-ccw" size={15} /> {t('cats.resetName')}
            </button>
          )}
          <IconColorPicker icon={i18n.categoryIcon(id)} color={i18n.categoryColor(id).startsWith('#') ? i18n.categoryColor(id) : ''} onIcon={(icon) => void saveCategories(updateCategory(cats, id, { icon }))} onColor={(color) => void saveCategories(updateCategory(cats, id, { color }))} />
          {error && <p className="error">{t(error)}</p>}
        </Card>

        <Card className="sub-card" title={t('cats.subsTitle')} subtitle={t('cats.subsSub')}>
          <div className="sub-list">
            <SortableList
              items={cat.subcategories.map((s) => ({
                key: s.key,
                label: subLabel(s.key),
                content: (
                  <>
                    <Icon name="grip-vertical" size={16} />
                    <span className="sub-name">
                      {subLabel(s.key)}
                      {isRequiredSub(id, s.key) && <small> · {t('cats.requiredSub')}</small>}
                    </span>
                    <Icon name="chevron-right" size={16} />
                  </>
                ),
              }))}
              onSelect={(key) => setRenaming({ key, text: subLabel(key) })}
              onMove={(key, index) => void saveCategories(moveSubcategoryToIndex(cats, id, key, index))}
              ariaLabel={(name) => t('cats.editSub', { name })}
              hint={t('cats.dragHint')}
            />
          </div>
          <div className="chip-input" style={{ marginTop: 12 }}>
            <input className="field" maxLength={24} autoComplete="off" placeholder={t('add.newSubPlaceholder')} aria-label={t('add.newSub')} value={newSub} onChange={(e) => setNewSub(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && void addSub()} />
            <button className="btn btn-brand" onClick={() => void addSub()}>{t('add.create')}</button>
          </div>
        </Card>

        {!isRequiredCategory(id) ? (
          <button className="btn btn-block btn-danger" onClick={() => setRemoving({ kind: 'category' })}>
            <Icon name="trash-2" size={17} /> {t('cats.deleteCategory')}
          </button>
        ) : (
          <p className="note">{t('cats.requiredCategory')}</p>
        )}
      </div>

      {moving && (
        <Dialog title={t('cats.moveTitle', { name: subLabel(moving) })} onClose={() => setMoving(null)}>
          <p className="dialog-sub">{t('cats.moveNote')}</p>
          <div className="choice-list">
            {cats
              .filter((c) => c.kind === cat.kind && c.id !== id)
              .map((c) => (
                <button key={c.id} className="choice-row" onClick={() => void moveTo(moving, c.id)}>
                  <CategoryIcon id={c.id} /> <span>{i18n.category(c.id)}</span>
                </button>
              ))}
          </div>
        </Dialog>
      )}
      {renaming && (() => {
        const key = renaming.key;
        const idx = cat.subcategories.findIndex((x) => x.key === key);
        const required = isRequiredSub(id, key);
        return (
          <Dialog title={t('cats.editSubTitle')} onClose={() => { setRenaming(null); setError(null); }}>
            <label className="field-label" htmlFor="sub-name" style={{ marginTop: 0 }}>{t('cats.subName')}</label>
            <div className="chip-input">
              <input className="field" id="sub-name" maxLength={24} autoComplete="off" value={renaming.text} onChange={(e) => setRenaming({ key, text: e.target.value })} onKeyDown={(e) => e.key === 'Enter' && void rename()} />
              <button className="btn btn-brand" onClick={() => void rename()}>{t('common.save')}</button>
            </div>
            {error && <p className="error">{t(error)}</p>}
            <p className="field-label">{t('cats.order')}</p>
            <div className="sub-order">
              <button className="btn" disabled={idx <= 0} onClick={() => void saveCategories(moveSubcategoryInList(cats, id, key, -1))}>
                <Icon name="arrow-up" size={16} /> {t('cats.moveUp')}
              </button>
              <button className="btn" disabled={idx === cat.subcategories.length - 1} onClick={() => void saveCategories(moveSubcategoryInList(cats, id, key, 1))}>
                <Icon name="arrow-down" size={16} /> {t('cats.moveDown')}
              </button>
            </div>
            {!required && (
              <div className="sub-more">
                <button className="btn btn-block" onClick={() => { setRenaming(null); setMoving(key); }}>
                  <Icon name="layers" size={16} /> {t('cats.moveTo')}
                </button>
                <button className="btn btn-block btn-danger-quiet" onClick={() => { setRenaming(null); setRemoving({ kind: 'sub', key }); }}>
                  <Icon name="trash-2" size={16} /> {t('cats.deleteSubShort')}
                </button>
              </div>
            )}
          </Dialog>
        );
      })()}
      {removing && <RemoveDialog data={data} cat={cat} subKey={removing.kind === 'sub' ? removing.key : undefined} label={removing.kind === 'sub' ? subLabel(removing.key) : i18n.category(id)} onClose={() => setRemoving(null)} onDone={removing.kind === 'category' ? onClose : undefined} />}
    </SubPage>
  );
}

/**
 * Borrar una categoría o una subcategoría. Si tiene movimientos, se elige a dónde pasan (una
 * subcategoría puede también dejarlos como están). Se puede deshacer.
 */
function RemoveDialog({ data, cat, subKey, label, onClose, onDone }: { data: LiveState; cat: CategoryDef; subKey?: string; label: string; onClose: () => void; onDone?: () => void }) {
  const i18n = useI18n();
  const { t } = i18n;
  const toast = useToast();
  const cats = data.profile.categories;
  const isSub = subKey !== undefined;
  const affected = movementsOf(data.transactions, cat.id, subKey).length;
  const options: Reassign[] = cats
    .filter((c) => c.kind === cat.kind && (isSub || c.id !== cat.id))
    .flatMap((c) => c.subcategories.filter((s) => !(c.id === cat.id && s.key === subKey)).map((s) => ({ categoryId: c.id, subcategory: s.key })));
  const keepOption = isSub ? 'keep' : null;
  const [choice, setChoice] = useState<string>(isSub ? 'keep' : options[0] ? `${options[0].categoryId}|${options[0].subcategory}` : '');
  const [error, setError] = useState<MessageKey | null>(null);
  const labelOf = (r: Reassign) => `${i18n.category(r.categoryId)} › ${cats.find((c) => c.id === r.categoryId)?.subcategories.find((s) => s.key === r.subcategory)?.name ?? i18n.sub(r.subcategory)}`;

  const confirm = async () => {
    const target = choice === 'keep' || !affected ? null : (() => {
      const [categoryId, subcategory] = choice.split('|');
      return { categoryId, subcategory };
    })();
    if (isSub) {
      const r = deleteSubcategory(cats, cat.id, subKey);
      if (!r.ok) return setError(`error.${r.error === 'required' ? 'subRequired' : 'lastSub'}` as MessageKey);
      await applyCategoryChange({ categories: r.categories, from: { categoryId: cat.id, subcategory: subKey }, target });
    } else {
      const r = deleteCategory(cats, data.profile.allocation, cat.id, affected > 0 || data.recurring.some((x) => x.categoryId === cat.id), target);
      if (!r.ok) return setError(`error.${r.error === 'targetRequired' ? 'reassignRequired' : 'categoryRequired'}` as MessageKey);
      await applyCategoryChange({ categories: r.categories, allocation: r.allocation, from: { categoryId: cat.id }, target });
    }
    onClose();
    onDone?.();
    toast(t('cats.deleted', { name: label }), { label: t('common.undo'), run: () => void undoLastChange() });
  };

  return (
    <Dialog title={t(isSub ? 'cats.deleteSubTitle' : 'cats.deleteCategoryTitle', { name: label })} onClose={onClose}>
      <p className="dialog-sub">{affected ? t('cats.affected', { n: affected }) : t('cats.noMovements')}</p>
      {affected > 0 && (
        <>
          <label className="field-label" htmlFor="reassign">{t('cats.reassign')}</label>
          <select className="field" id="reassign" value={choice} onChange={(e) => setChoice(e.target.value)}>
            {keepOption && <option value="keep">{t('cats.keepAsIs')}</option>}
            {options.map((r) => (
              <option key={`${r.categoryId}|${r.subcategory}`} value={`${r.categoryId}|${r.subcategory}`}>{labelOf(r)}</option>
            ))}
          </select>
          <p className="card-sub">{t(isSub ? 'cats.reassignSubNote' : 'cats.reassignNote')}</p>
        </>
      )}
      {error && <p className="error">{t(error)}</p>}
      <button className="btn btn-danger btn-block" style={{ marginTop: 16 }} onClick={() => void confirm()}>
        <Icon name="trash-2" size={17} /> {t('common.delete')}
      </button>
    </Dialog>
  );
}
