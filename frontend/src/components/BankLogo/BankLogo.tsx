import { useState } from 'react';
import styles from './BankLogo.module.css';

interface BankLogoProps {
  imageUrl: string | null;
  bankName: string;
}

export function BankLogo({ imageUrl, bankName }: BankLogoProps) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const imgError = Boolean(imageUrl && failedUrl === imageUrl);

  return (
    <div className={styles.container}>
      {imageUrl && !imgError ? (
        <img
          src={imageUrl}
          alt={bankName}
          className={styles.image}
          onError={() => setFailedUrl(imageUrl ?? null)}
        />
      ) : (
        <div className={styles.placeholder}>
          {bankName.charAt(0).toUpperCase()}
        </div>
      )}
    </div>
  );
}
