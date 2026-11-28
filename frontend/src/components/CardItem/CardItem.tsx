import type { BankCard } from '../../types/card';
import { BankLogo } from '../BankLogo/BankLogo';
import { CardCover } from '../CardCover/CardCover';
import styles from './CardItem.module.css';

interface CardItemProps {
  card: BankCard;
  typeLabel: string;
}

export function CardItem({ card, typeLabel }: CardItemProps) {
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
        />

        <h2 className={styles.title}>{card.name}</h2>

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
        </div>
      </div>

      <div>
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
