import { useEffect } from 'react';
import type { BankCard } from '../../types/card';
import { getCategoryIcon } from '../../utils/categoryIcon';
import { getPromoStatus } from '../../utils/promoStatus';
import { BankLogo } from '../BankLogo/BankLogo';
import styles from './CardModal.module.css';


interface CardModalProps {
  card: BankCard | null;
  typeLabel: string;
  isFavorite: boolean;
  isCompared: boolean;
  onToggleFavorite: (id: number) => void;
  onToggleCompare: (id: number) => void;
  onClose: () => void;
}

export function CardModal({
  card,
  typeLabel,
  isFavorite,
  isCompared,
  onToggleFavorite,
  onToggleCompare,
  onClose,
}: CardModalProps) {
  useEffect(() => {
    if (!card) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [card, onClose]);

  if (!card) return null;

  const categories = card.cashback_categories
    ? card.cashback_categories
      .split(',')
      .map((c) => c.trim())
      .filter(Boolean)
    : [];

   
  const { isLastDay, formattedDate } = getPromoStatus(card.promo_until);  


  return (
    <div className={styles.backdrop} onClick={onClose}>
      <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
        <button type="button" className={styles.closeBtn} onClick={onClose} aria-label="Закрыть">
          ✕
        </button>

        <div className={styles.topRow}>
          <BankLogo imageUrl={card.image_url} bankName={card.bank_name} />
          <span className={styles.bankName}>{card.bank_name}</span>
          <span className={styles.typeBadge}>{typeLabel}</span>
        </div>

        <h2 className={styles.title}>{card.name}</h2>

        {card.card_image_url && (
          <div className={styles.coverBox}>
            <img src={card.card_image_url} alt={card.name} className={styles.coverImg} />
          </div>
        )}

        {card.promo_text && (
          <div className={`${styles.promoBox} ${isLastDay ? styles.promoBoxUrgent : ''}`}>
            🎁 {card.promo_text}
            {formattedDate && (
              isLastDay ? (
                <div>
                  <span className={styles.promoUrgentLabel}>🔥 Последний день акции!</span>
                </div>
              ) : (
                <span className={styles.promoDate}>Действует до {formattedDate}</span>
              )
            )}
          </div>
        )}

        <h3 className={styles.sectionTitle}>Условия по карте</h3>
        <div className={styles.conditionsTable}>
          <div className={styles.conditionRow}>
            <span className={styles.conditionLabel}>Максимальный кэшбэк</span>
            <span className={styles.conditionValue}>{card.cashback_percent}%</span>
          </div>
          <div className={styles.conditionRow}>
            <span className={styles.conditionLabel}>Обслуживание</span>
            <span className={styles.conditionValue}>
              {card.annual_fee === 0 ? 'Бесплатно' : `${card.annual_fee} ₽/год`}
            </span>
          </div>
          {card.grace_period > 0 && (
            <div className={styles.conditionRow}>
              <span className={styles.conditionLabel}>Льготный период</span>
              <span className={styles.conditionValue}>до {card.grace_period} дней</span>
            </div>
          )}
          {card.interest_rate > 0 && (
            <div className={styles.conditionRow}>
              <span className={styles.conditionLabel}>Процент на остаток</span>
              <span className={styles.conditionValue}>до {card.interest_rate}% годовых</span>
            </div>
          )}
          {card.extra_conditions?.map((cond, idx) => (
            <div key={idx} className={styles.conditionRow}>
              <span className={styles.conditionLabel}>{cond.label}</span>
              <span className={styles.conditionValue}>{cond.value}</span>
            </div>
          ))}
        </div>

        {categories.length > 0 && (
          <>
            <h3 className={styles.sectionTitle}>Категории кэшбэка</h3>
            <div className={styles.categoriesList}>
              {categories.map((cat) => (
                <span key={cat} className={styles.categoryChip}>
                  {getCategoryIcon(cat)} {cat}
                </span>
              ))}
            </div>
          </>
        )}

        {card.description && (
          <>
            <h3 className={styles.sectionTitle}>Подробное описание</h3>
            <p className={styles.description}>{card.description}</p>
          </>
        )}

        <div className={styles.footerActions}>
          <button
            type="button"
            className={`${styles.iconBtn} ${isFavorite ? styles.iconBtnActive : ''}`}
            onClick={() => onToggleFavorite(card.id)}
          >
            {isFavorite ? '❤️ В избранном' : '🤍 В избранное'}
          </button>
          <button
            type="button"
            className={`${styles.iconBtn} ${isCompared ? styles.iconBtnActive : ''}`}
            onClick={() => onToggleCompare(card.id)}
          >
            ⚖️ {isCompared ? 'В сравнении' : 'Сравнить'}
          </button>
          <a
            href={card.apply_url}
            target="_blank"
            rel="noopener noreferrer"
            className={styles.ctaBtn}
          >
            Оформить карту
          </a>
        </div>
      </div>
    </div>
  );
}
