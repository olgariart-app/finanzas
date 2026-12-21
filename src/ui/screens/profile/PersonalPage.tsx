// «Tu perfil»: nombre y foto (del dispositivo) o iniciales. Sin correo ni teléfono: no hay cuentas.
import { useEffect, useState } from 'react';
import { MAX_AVATAR_LENGTH, MAX_NAME } from '../../../core/profile';
import { updateProfile, type LiveState } from '../../../data';
import { pickImage, squareThumbnail } from '../../../platform/images';
import { Avatar } from '../../components/Brand';
import { useToast } from '../../components/Feedback';
import { Icon } from '../../components/Icon';
import { SubPage } from '../../components/SubPage';
import { useI18n } from '../../i18n';

export function PersonalPage({ data, onClose }: { data: LiveState; onClose: () => void }) {
  const { t } = useI18n();
  const toast = useToast();
  const p = data.profile;
  const [name, setName] = useState(p.name);
  useEffect(() => setName(p.name), [p.name]);

  const choose = async () => {
    const file = await pickImage();
    if (!file) return;
    try {
      const avatar = await squareThumbnail(file);
      if (avatar.length > MAX_AVATAR_LENGTH) return toast(t('personal.photoError'));
      await updateProfile({ avatar });
      toast(t('personal.photoSaved'));
    } catch {
      toast(t('personal.photoError'));
    }
  };
  const remove = async () => {
    const previous = p.avatar;
    await updateProfile({ avatar: null });
    toast(t('personal.photoRemoved'), { label: t('common.undo'), run: () => void updateProfile({ avatar: previous }) });
  };

  return (
    <SubPage title={t('profile.sectionProfile')} onClose={onClose}>
      <div className="card personal">
        <Avatar name={name} src={p.avatar} className="avatar-xl" />
        <div className="btn-row">
          <button className="btn" onClick={() => void choose()}>
            <Icon name="image" size={17} /> {p.avatar ? t('personal.change') : t('personal.choose')}
          </button>
          {p.avatar && (
            <button className="btn" onClick={() => void remove()}>
              <Icon name="trash-2" size={17} /> {t('personal.remove')}
            </button>
          )}
        </div>
        <p className="card-sub">{t('personal.photoHint')}</p>
        <label className="field-label" htmlFor="name">{t('profile.name')}</label>
        <input
          className="field"
          id="name"
          placeholder={t('profile.namePlaceholder')}
          maxLength={MAX_NAME}
          autoComplete="off"
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            void updateProfile({ name: e.target.value });
          }}
        />
        <p className="card-sub">{t('personal.privacy')}</p>
      </div>
    </SubPage>
  );
}
