import { useCallback, useEffect, useMemo, useState } from 'react';
import type { RegionOption } from '../../types/card';
import styles from './RegionModal.module.css';

interface RegionModalProps {
  isOpen: boolean;
  regions: RegionOption[];
  selectedRegionId: number | null;
  onSelect: (id: number | null) => void;
  onClose: () => void;
}

const POPULAR_CODES = ['77', '78', '50', '47', '23', '66', '16', '54'];

export function RegionModal({
  isOpen,
  regions,
  selectedRegionId,
  onSelect,
  onClose,
}: RegionModalProps) {
  const [query, setQuery] = useState<string>('');

  const handleClose = useCallback(() => {
    setQuery('');
    onClose();
  }, [onClose]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, handleClose]);

  const popularRegions = useMemo(
    () => regions.filter((r) => POPULAR_CODES.includes(r.code)),
    [regions]
  );

  const filteredRegions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return regions;
    return regions.filter(
      (r) => r.name.toLowerCase().includes(q) || r.code.toLowerCase().includes(q)
    );
  }, [regions, query]);

  if (!isOpen) return null;

  const handleChoose = (id: number | null) => {
    onSelect(id);
    handleClose();
  };

  return (
    <div className={styles.backdrop} onClick={handleClose}>
      <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
        <div className={styles.header}>
          <h2 className={styles.title}>Выберите ваш регион</h2>
          <button
            type="button"
            className={styles.closeBtn}
            onClick={handleClose}
            aria-label="Закрыть"
          >
            ✕
          </button>
        </div>

        <div className={styles.searchSection}>
          <input
            type="text"
            className={styles.searchInput}
            placeholder="Введите название города или региона..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoFocus
          />

          <div className={styles.popularRow}>
            <button
              type="button"
              className={`${styles.popularChip} ${selectedRegionId === null ? styles.popularChipActive : ''}`}
              onClick={() => handleChoose(null)}
            >
              🇷🇺 Вся Россия
            </button>
            {popularRegions.map((reg) => (
              <button
                key={reg.id}
                type="button"
                className={`${styles.popularChip} ${selectedRegionId === reg.id ? styles.popularChipActive : ''}`}
                onClick={() => handleChoose(reg.id)}
              >
                {reg.name}
              </button>
            ))}
          </div>
        </div>

        <div className={styles.grid}>
          <button
            type="button"
            className={`${styles.regionBtn} ${selectedRegionId === null ? styles.regionBtnActive : ''}`}
            onClick={() => handleChoose(null)}
          >
            🇷🇺 Вся Россия (все предложения)
          </button>

          {filteredRegions.map((reg) => (
            <button
              key={reg.id}
              type="button"
              className={`${styles.regionBtn} ${selectedRegionId === reg.id ? styles.regionBtnActive : ''}`}
              onClick={() => handleChoose(reg.id)}
            >
              {reg.name}
            </button>
          ))}

          {filteredRegions.length === 0 && (
            <div className={styles.empty}>Регион не найден. Попробуйте изменить запрос.</div>
          )}
        </div>
      </div>
    </div>
  );
}
