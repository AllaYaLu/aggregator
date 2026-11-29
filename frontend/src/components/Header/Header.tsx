import { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { useAppContext } from '../../context/AppContext';
import { RegionModal } from '../RegionModal/RegionModal';
import styles from './Header.module.css';

export function Header() {
  const {
    regions,
    selectedRegionId,
    setSelectedRegionId,
    favoriteIds,
    compareIds,
  } = useAppContext();

  const [isRegionModalOpen, setIsRegionModalOpen] = useState<boolean>(false);

  const currentRegionName =
    selectedRegionId === null
      ? 'Вся Россия'
      : regions.find((r) => r.id === selectedRegionId)?.name ?? 'Вся Россия';

  return (
    <>
      <header className={styles.header}>
        <div className={styles.container}>
          <div className={styles.leftGroup}>
            <Link to="/" className={styles.logo}>
              <span className={styles.logoBase}>НАЙ</span>
              <span className={styles.logoGlow}>ДУ</span>
              <span className={styles.domain}>.online</span>
            </Link>

            <button
              type="button"
              className={styles.regionWrapper}
              onClick={() => setIsRegionModalOpen(true)}
              title="Нажмите, чтобы выбрать регион"
              style={{
                cursor: 'pointer',
                fontFamily: 'Manrope, sans-serif',
                fontSize: '13px',
                fontWeight: 700,
                color: '#4a0e80',
              }}
            >
              <span>📍</span>
              <span>{currentRegionName}</span>
              <span style={{ fontSize: '10px', opacity: 0.7 }}>▼</span>
            </button>
          </div>

          <nav className={styles.nav}>
            <NavLink
              to="/"
              end
              className={({ isActive }) =>
                `${styles.navLink} ${isActive ? styles.navLinkActive : ''}`
              }
            >
              Главная
            </NavLink>

            <NavLink
              to="/catalog"
              className={({ isActive }) =>
                `${styles.navLink} ${isActive ? styles.navLinkActive : ''}`
              }
            >
              Каталог карт
            </NavLink>

            <NavLink
              to="/favorites"
              className={({ isActive }) =>
                `${styles.navLink} ${isActive ? styles.navLinkActive : ''}`
              }
            >
              <span>❤️ Избранное</span>
              {favoriteIds.length > 0 && (
                <span className={styles.counter}>{favoriteIds.length}</span>
              )}
            </NavLink>

            <NavLink
              to="/compare"
              className={({ isActive }) =>
                `${styles.navLink} ${isActive ? styles.navLinkActive : ''}`
              }
            >
              <span>⚖️ Сравнение</span>
              {compareIds.length > 0 && (
                <span className={styles.counter}>{compareIds.length}</span>
              )}
            </NavLink>
          </nav>
        </div>
      </header>

      <RegionModal
        isOpen={isRegionModalOpen}
        regions={regions}
        selectedRegionId={selectedRegionId}
        onSelect={setSelectedRegionId}
        onClose={() => setIsRegionModalOpen(false)}
      />
    </>
  );
}
