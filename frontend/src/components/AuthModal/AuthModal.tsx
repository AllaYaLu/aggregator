import { useEffect, useState, type FormEvent } from 'react';
import { useAuth } from '../../context/AuthContext';
import styles from './AuthModal.module.css';

export function AuthModal() {
  const {
    isAuthModalOpen,
    authModalMode,
    openAuthModal,
    closeAuthModal,
    login,
    register,
  } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isAuthModalOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeAuthModal();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isAuthModalOpen, closeAuthModal]);

  if (!isAuthModalOpen) return null;

  const isRegister = authModalMode === 'register';

  const switchMode = (mode: 'login' | 'register') => {
    setError(null);
    openAuthModal(mode);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      if (isRegister) {
        await register(email, password, fullName);
      } else {
        await login(email, password);
      }
      setEmail('');
      setPassword('');
      setFullName('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Произошла ошибка');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className={styles.backdrop} onClick={closeAuthModal}>
      <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          className={styles.closeBtn}
          onClick={closeAuthModal}
          aria-label="Закрыть"
        >
          ✕
        </button>

        <div className={styles.tabs}>
          <button
            type="button"
            className={`${styles.tabBtn} ${!isRegister ? styles.tabBtnActive : ''}`}
            onClick={() => switchMode('login')}
          >
            Вход
          </button>
          <button
            type="button"
            className={`${styles.tabBtn} ${isRegister ? styles.tabBtnActive : ''}`}
            onClick={() => switchMode('register')}
          >
            Регистрация
          </button>
        </div>

        <h2 className={styles.title}>
          {isRegister ? 'Создать аккаунт' : 'С возвращением!'}
        </h2>
        <p className={styles.subtitle}>
          {isRegister
            ? 'Сохраняйте избранные карты, комментируйте статьи и ведите свой блог.'
            : 'Войдите в личный кабинет НАЙДУ.ONLINE'}
        </p>

        <form className={styles.form} onSubmit={handleSubmit}>
          {isRegister && (
            <div className={styles.field}>
              <label className={styles.label} htmlFor="auth-fullname">
                Имя или псевдоним
              </label>
              <input
                id="auth-fullname"
                type="text"
                className={styles.input}
                placeholder="Например: Анна Смирнова"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
                minLength={2}
              />
            </div>
          )}

          <div className={styles.field}>
            <label className={styles.label} htmlFor="auth-email">
              Email
            </label>
            <input
              id="auth-email"
              type="email"
              className={styles.input}
              placeholder="name@example.ru"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div className={styles.field}>
            <label className={styles.label} htmlFor="auth-password">
              Пароль
            </label>
            <input
              id="auth-password"
              type="password"
              className={styles.input}
              placeholder="Минимум 6 символов"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={6}
            />
          </div>

          {error && <div className={styles.errorBox}>{error}</div>}

          <button type="submit" className={styles.submitBtn} disabled={submitting}>
            {submitting
              ? 'Подождите...'
              : isRegister
                ? 'Зарегистрироваться'
                : 'Войти в кабинет'}
          </button>
        </form>
      </div>
    </div>
  );
}
