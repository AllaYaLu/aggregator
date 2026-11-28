import styles from './Header.module.css';

export function Header() {
  return (
    <header className={styles.header}>
      <div className={styles.container}>
        <a href="/" className={styles.logo}>
          <span className={styles.logoBase}>НАЙ</span>
          <span className={styles.logoGlow}>ДУ</span>
          <span className={styles.domain}>.online</span>
        </a>
        <span className={styles.subtitle}>Умный подбор банковских карт</span>
      </div>
    </header>
  );
}
