import styles from './Header.module.css';

interface HeaderProps {
  favoritesCount: number;
  compareCount: number;
}

export function Header({ favoritesCount, compareCount }: HeaderProps) {
  return (
    <header className={styles.header}>
      <div className={styles.container}>
        <a href="/" className={styles.logo}>
          <span className={styles.logoBase}>НАЙ</span>
          <span className={styles.logoGlow}>ДУ</span>
          <span className={styles.domain}>.online</span>
        </a>

        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          <span className={styles.subtitle}>
            ❤️ Избранное: <strong>{favoritesCount}</strong>
          </span>
          <span className={styles.subtitle}>
            ⚖️ Сравнение: <strong>{compareCount}</strong>
          </span>
        </div>
      </div>
    </header>
  );
}
