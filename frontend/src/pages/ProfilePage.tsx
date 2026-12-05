import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { API_URL } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import styles from './ProfilePage.module.css';

const ROLE_LABELS: Record<string, string> = {
  user: 'Читатель',
  author: 'Автор блога',
  admin: 'Администратор',
};

export function ProfilePage() {
  const {
    user,
    isLoading,
    openAuthModal,
    logout,
    updateProfile,
    uploadAvatar,
    changePassword,
  } = useAuth();

  const [fullName, setFullName] = useState('');
  const [bio, setBio] = useState('');
  const [profileStatus, setProfileStatus] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [pwdStatus, setPwdStatus] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [savingPwd, setSavingPwd] = useState(false);

  useEffect(() => {
    if (user) {
      setFullName(user.full_name);
      setBio(user.bio ?? '');
    }
  }, [user]);

  if (isLoading) {
    return (
      <div className={styles.container}>
        <div className={styles.guestBox}>Загрузка профиля...</div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className={styles.container}>
        <div className={styles.guestBox}>
          <h1 className={styles.guestTitle}>Личный кабинет НАЙДУ.ONLINE</h1>
          <p className={styles.guestText}>
            Войдите или зарегистрируйтесь, чтобы управлять профилем, сохранять карты и оставлять
            комментарии в блоге.
          </p>
          <button type="button" className={styles.saveBtn} onClick={() => openAuthModal('login')}>
            Войти или зарегистрироваться
          </button>
        </div>
      </div>
    );
  }

  const avatarSrc = user.avatar_url
    ? user.avatar_url.startsWith('http')
      ? user.avatar_url
      : `${API_URL}${user.avatar_url}`
    : null;

  const initials = user.full_name
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const handleAvatarChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setProfileStatus(null);
    try {
      await uploadAvatar(file);
      setProfileStatus({ type: 'ok', text: 'Аватар успешно обновлён' });
    } catch (err) {
      setProfileStatus({
        type: 'err',
        text: err instanceof Error ? err.message : 'Не удалось загрузить фото',
      });
    }
  };

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setProfileStatus(null);
    setSavingProfile(true);
    try {
      await updateProfile({ full_name: fullName, bio });
      setProfileStatus({ type: 'ok', text: 'Данные профиля сохранены' });
    } catch (err) {
      setProfileStatus({
        type: 'err',
        text: err instanceof Error ? err.message : 'Ошибка сохранения',
      });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: FormEvent) => {
    e.preventDefault();
    setPwdStatus(null);
    setSavingPwd(true);
    try {
      await changePassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setPwdStatus({ type: 'ok', text: 'Пароль успешно изменён' });
    } catch (err) {
      setPwdStatus({
        type: 'err',
        text: err instanceof Error ? err.message : 'Ошибка смены пароля',
      });
    } finally {
      setSavingPwd(false);
    }
  };

  const isAuthorOrAdmin = user.role === 'author' || user.role === 'admin';

  return (
    <div className={styles.container}>
      <div className={styles.headerCard}>
        <div className={styles.userMain}>
          <div className={styles.avatarWrapper}>
            {avatarSrc ? (
              <img src={avatarSrc} alt={user.full_name} className={styles.avatarImg} />
            ) : (
              <div className={styles.avatarFallback}>{initials}</div>
            )}
            <label className={styles.avatarUploadLabel} title="Загрузить фото">
              📷
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                className={styles.hiddenInput}
                onChange={handleAvatarChange}
              />
            </label>
          </div>

          <div>
            <div className={styles.nameRow}>
              <h1 className={styles.userName}>{user.full_name}</h1>
              <span
                className={`${styles.roleBadge} ${
                  user.role === 'admin'
                    ? styles.roleBadgeAdmin
                    : user.role === 'author'
                      ? styles.roleBadgeAuthor
                      : ''
                }`}
              >
                {ROLE_LABELS[user.role] ?? user.role}
              </span>
            </div>
            <p className={styles.userEmail}>{user.email}</p>
          </div>
        </div>

        <div className={styles.headerActions}>
          {isAuthorOrAdmin && (
            <Link to="/studio" className={styles.studioBtn}>
              ✍️ Студия автора
            </Link>
          )}
          <button type="button" className={styles.logoutBtn} onClick={logout}>
            Выйти
          </button>
        </div>
      </div>

      <div className={styles.grid}>
        <section className={styles.card}>
          <h2 className={styles.cardTitle}>Личные данные</h2>
          <form className={styles.form} onSubmit={handleSaveProfile}>
            <div className={styles.field}>
              <label className={styles.label} htmlFor="profile-name">
                Имя или псевдоним
              </label>
              <input
                id="profile-name"
                type="text"
                className={styles.input}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
                minLength={2}
              />
            </div>

            <div className={styles.field}>
              <label className={styles.label} htmlFor="profile-bio">
                Подпись / о себе (видна под статьями)
              </label>
              <textarea
                id="profile-bio"
                className={styles.textarea}
                placeholder="Например: Финансовый обозреватель, эксперт по кэшбэку"
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                maxLength={300}
              />
            </div>

            {profileStatus && (
              <div
                className={
                  profileStatus.type === 'ok' ? styles.successMsg : styles.errorMsg
                }
              >
                {profileStatus.text}
              </div>
            )}

            <button type="submit" className={styles.saveBtn} disabled={savingProfile}>
              {savingProfile ? 'Сохранение...' : 'Сохранить изменения'}
            </button>
          </form>
        </section>

        <section className={styles.card}>
          <h2 className={styles.cardTitle}>Безопасность</h2>
          <form className={styles.form} onSubmit={handleChangePassword}>
            <div className={styles.field}>
              <label className={styles.label} htmlFor="cur-pwd">
                Текущий пароль
              </label>
              <input
                id="cur-pwd"
                type="password"
                className={styles.input}
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                required
              />
            </div>

            <div className={styles.field}>
              <label className={styles.label} htmlFor="new-pwd">
                Новый пароль
              </label>
              <input
                id="new-pwd"
                type="password"
                className={styles.input}
                placeholder="Минимум 6 символов"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
                minLength={6}
              />
            </div>

            {pwdStatus && (
              <div className={pwdStatus.type === 'ok' ? styles.successMsg : styles.errorMsg}>
                {pwdStatus.text}
              </div>
            )}

            <button type="submit" className={styles.saveBtn} disabled={savingPwd}>
              {savingPwd ? 'Обновление...' : 'Обновить пароль'}
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
