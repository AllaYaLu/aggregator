import { useEffect, useState } from 'react';
import styles from './CardCover.module.css';

interface CardCoverProps {
  cardImageUrl: string | null;
  cardName: string;
  bankName: string;
}

export function CardCover({ cardImageUrl, cardName, bankName }: CardCoverProps) {
  const [imgError, setImgError] = useState<boolean>(false);

  useEffect(() => {
    setImgError(false);
  }, [cardImageUrl]);

  if (cardImageUrl && !imgError) {
    return (
      <div className={styles.wrapper}>
        <img
          src={cardImageUrl}
          alt={`${bankName} — ${cardName}`}
          className={styles.image}
          onError={() => setImgError(true)}
        />
      </div>
    );
  }

  return (
    <div className={styles.placeholder}>
      <span className={styles.bank}>{bankName}</span>
      <span className={styles.name}>{cardName}</span>
    </div>
  );
}
