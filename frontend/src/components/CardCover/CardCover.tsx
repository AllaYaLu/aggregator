import { useState } from 'react';
import type { CardBadge } from '../../types/card';
import styles from './CardCover.module.css';

interface CardCoverProps {
  cardImageUrl: string | null;
  cardName: string;
  bankName: string;
  badge: CardBadge | null;
  isFavorite: boolean;
  isCompared: boolean;
  onToggleFavorite: () => void;
  onToggleCompare: () => void;
}

export function CardCover({
  cardImageUrl,
  cardName,
  bankName,
  badge,
  isFavorite,
  isCompared,
  onToggleFavorite,
  onToggleCompare,
}: CardCoverProps) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const imgError = Boolean(cardImageUrl && failedUrl === cardImageUrl);


  return (
    <div className={styles.container}>
      {badge && (
        <span
          className={styles.badge}
          style={{ backgroundColor: badge.bg_color, color: badge.text_color }}
        >
          {badge.name}
        </span>
      )}

      <div className={styles.actions}>
        <button
          type="button"
          className={`${styles.actionBtn} ${isFavorite ? styles.actionBtnActive : ''}`}
          onClick={onToggleFavorite}
          title={isFavorite ? 'Убрать из избранного' : 'Добавить в избранное'}
          aria-label="Избранное"
        >
          {isFavorite ? '❤️' : '🤍'}
        </button>
        <button
          type="button"
          className={`${styles.actionBtn} ${isCompared ? styles.actionBtnActive : ''}`}
          onClick={onToggleCompare}
          title={isCompared ? 'Убрать из сравнения' : 'Добавить к сравнению'}
          aria-label="Сравнение"
        >
          ⚖️
        </button>
      </div>

      {cardImageUrl && !imgError ? (
        <img
          src={cardImageUrl}
          alt={`${bankName} — ${cardName}`}
          className={styles.image}
          onError={() => setFailedUrl(cardImageUrl ?? null)}
        />
      ) : (
        <div className={styles.placeholder}>
          <span className={styles.bank}>{bankName}</span>
          <span className={styles.name}>{cardName}</span>
        </div>
      )}
    </div>
  );
}
