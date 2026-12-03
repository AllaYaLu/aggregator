import { useEffect, useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { useAppContext } from '../../context/AppContext';
import { RegionModal } from '../RegionModal/RegionModal';
import styles from './Header.module.css';

const REGION_CONFIRMED_KEY = 'naidu_region_confirmed';
const REGION_ID_KEY = 'naidu_region_id';

export function Header() {
  const {
    regions,
    selectedRegionId,
    setSelectedRegionId,
    favoriteIds,
    compareIds,
  } = useAppContext();

  const [isRegionModalOpen, setIsRegionModalOpen] = useState<boolean>(false);
  const [showRegionPopover, setShowRegionPopover] = useState<boolean>(false);
  const [detectedRegionName, setDetectedRegionName] = useState<string>('');

  useEffect(() => {
    const isConfirmed = localStorage.getItem(REGION_CONFIRMED_KEY) === 'true';
    const hasSavedRegion = localStorage.getItem(REGION_ID_KEY) !== null;

    if (isConfirmed || hasSavedRegion) {
      return;
    }

    let isMounted = true;

    fetch('/api/detect-region')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!isMounted || !data || !data.id) return;
        setSelectedRegionId(data.id);
        setDetectedRegionName(data.name);
        setShowRegionPopover(true);
      })
      .catch(() => {
        // При сетевой ошибке молча оставляем поведение по умолчанию
      });

    return () => {
      isMounted = false;
    };
  }, [setSelectedRegionId]);

  const handleConfirmRegion = () => {
    localStorage.setItem(REGION_CONFIRMED_KEY, 'true');
    setShowRegionPopover(false);
  };

  const handleChooseOtherRegion = () => {
    localStorage.setItem(REGION_CONFIRMED_KEY, 'true');
    setShowRegionPopover(false);
    setIsRegionModalOpen(true);
  };

  const handleSelectRegionFromModal = (regionId: number | null) => {
    localStorage.setItem(REGION_CONFIRMED_KEY, 'true');
    setShowRegionPopover(false);
    setSelectedRegionId(regionId);
  };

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

            <div className={styles.regionBox}>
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

              {showRegionPopover && detectedRegionName && (
                <div className={styles.regionPopover} role="dialog" aria-label="Подтверждение региона">
                  <p className={styles.popoverText}>
                    Ваш регион — <strong>{detectedRegionName}</strong>?
                  </p>
                  <div className={styles.popoverActions}>
                    <button
                      type="button"
                      className={styles.popoverConfirmBtn}
                      onClick={handleConfirmRegion}
                    >
                      Да, верно
                    </button>
                    <button
                      type="button"
                      className={styles.popoverOtherBtn}
                      onClick={handleChooseOtherRegion}
                    >
                      Выбрать другой
                    </button>
                  </div>
                </div>
              )}
            </div>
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
        onSelect={handleSelectRegionFromModal}
        onClose={() => setIsRegionModalOpen(false)}
      />
    </>
  );
}
