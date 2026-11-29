import type { BankCard } from '../../types/card';
import { getCategoryIcon } from '../../utils/categoryIcon';
import { getPromoStatus } from '../../utils/promoStatus';
import { BankLogo } from '../BankLogo/BankLogo';
import { CardCover } from '../CardCover/CardCover';
import styles from './CardItem.module.css';

interface CardItemProps {
  card: BankCard;
  typeLabel: string;
  isFavorite: boolean;
  isCompared: boolean;
  onToggleFavorite: (id: number) => void;
  onToggleCompare: (id: number) => void;
  onOpenDetails: (card: BankCard) => void;
}

export function CardItem({
  card,
  typeLabel,
  isFavorite,
  isCompared,
  onToggleFavorite,
  onToggleCompare,
  onOpenDetails,
}: CardItemProps) {
  // Определяем 3-е условие для миниатюры:
  // 1) Приоритет — условие из extra_conditions с галочкой is_highlighted
  // 2) Иначе льготный период (если > 0)
  // 3) Иначе процент на остаток (если > 0)
  const highlightedExtra = card.extra_conditions?.find((item) => item.is_highlighted);
  let thirdCondition: { label: string; value: string } | null = null;

  if (highlightedExtra) {
    thirdCondition = { label: highlightedExtra.label, value: highlightedExtra.value };
  } else if (card.grace_period > 0) {
    thirdCondition = { label: 'Льготный период', value: `до ${card.grace_period} дн.` };
  } else if (card.interest_rate > 0) {
    thirdCondition = { label: 'На остаток', value: `до ${card.interest_rate}%` };
  }

  const { isLastDay, formattedDate } = getPromoStatus(card.promo_until);

  const categories = card.cashback_categories
    ? card.cashback_categories
      .split(',')
      .map((c) => c.trim())
      .filter(Boolean)
      .slice(0, 4)
    : [];

  return (
    <article className={styles.card}>
      <div>
        <div className={styles.header}>
          <div className={styles.bankInfo}>
            <BankLogo imageUrl={card.image_url} bankName={card.bank_name} />
            <span className={styles.bankName}>{card.bank_name}</span>
          </div>

          <span className={styles.typeBadge}>{typeLabel}</span>
        </div>

        <CardCover
          cardImageUrl={card.card_image_url}
          cardName={card.name}
          bankName={card.bank_name}
          badge={card.badge}
          isFavorite={isFavorite}
          isCompared={isCompared}
          onToggleFavorite={() => onToggleFavorite(card.id)}
          onToggleCompare={() => onToggleCompare(card.id)}
        />

        <h2 className={styles.title}>{card.name}</h2>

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

        {categories.length > 0 && (
          <div className={styles.categories}>
            {categories.map((cat) => (
              <span key={cat} className={styles.categoryChip}>
                {getCategoryIcon(cat)} {cat}
              </span>
            ))}
          </div>
        )}

        <div className={styles.featuresList}>
          <div className={styles.featureItem}>
            <span>Кэшбэк до</span>
            <span className={styles.featureValue}>{card.cashback_percent}%</span>
          </div>
          <div className={styles.featureItem}>
            <span>Обслуживание</span>
            <span className={styles.featureValue}>
              {card.annual_fee === 0 ? 'Бесплатно' : `${card.annual_fee} ₽/год`}
            </span>
          </div>
          {thirdCondition && (
            <div className={styles.featureItem}>
              <span>{thirdCondition.label}</span>
              <span className={styles.featureValue}>{thirdCondition.value}</span>
            </div>
          )}
        </div>
      </div>

      <div className={styles.buttonsGroup}>
        <button
          type="button"
          className={styles.btnDetails}
          onClick={() => onOpenDetails(card)}
        >
          Подробнее
        </button>

        <a
          href={card.apply_url}
          target="_blank"
          rel="noopener noreferrer"
          className={styles.btnCta}
        >
          Оформить карту
        </a>
      </div>
    </article>
  );
}
