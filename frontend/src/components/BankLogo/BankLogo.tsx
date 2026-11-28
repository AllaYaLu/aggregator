import { useEffect, useState } from 'react';
import styles from './BankLogo.module.css';

interface BankLogoProps {
  imageUrl: string | null;
  bankName: string;
}

export function BankLogo({ imageUrl, bankName }: BankLogoProps) {
  const [imgError, setImgError] = useState<boolean>(false);

  useEffect(() => {
    setImgError(false);
  }, [imageUrl]);

  return (
    <div className={styles.container}>
      {imageUrl && !imgError ? (
        <img
          src={imageUrl}
          alt={bankName}
          className={styles.image}
          onError={() => setImgError(true)}
        />
      ) : (
        <div className={styles.placeholder}>
          {bankName.charAt(0).toUpperCase()}
        </div>
      )}
    </div>
  );
}
