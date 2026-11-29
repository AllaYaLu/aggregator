import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { BankLogo } from '../components/BankLogo/BankLogo';
import { API_URL, useAppContext } from '../context/AppContext';
import type { BankCard } from '../types/card';
import { getCategoryIcon } from '../utils/categoryIcon';
import { getPromoStatus } from '../utils/promoStatus';
import styles from './CardDetailPage.module.css';

export function CardDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { cardTypeLabels, favoriteIds, compareIds, toggleFavorite, toggleCompare } =
    useAppContext();

  const [card, setCard] = useState<BankCard | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [notFound, setNotFound] = useState<boolean>(false);

  useEffect(() => {
    const fetchCard = async () => {
      setLoading(true);
      setNotFound(false);
      try {
        const response = await fetch(`${API_URL}/api/cards/${id}`);
        if (response.status === 404) {
          setNotFound(true);
          return;
        }
        if (response.ok) {
          setCard(await response.json());
        }
      } finally {
        setLoading(false);
      }
    };

    fetchCard();
  }, [id]);

  if (loading) {
    return (
      <main className="main-container">
        <div className="status-box">Загружаем информацию о карте...</div>
      </main>
    );
  }

  if (notFound || !card) {
    return (
      <main className="main-container">
        <div className="status-box">
          <p>Карта не найдена или была удалена.</p>
          <Link to="/catalog" className="reset-btn">
            Вернуться в каталог
          </Link>
        </div>
      </main>
    );
  }

  const isFavorite = favoriteIds.includes(card.id);
  const isCompared = compareIds.includes(card.id);
  const { isLastDay, formattedDate } = getPromoStatus(card.promo_until);
  const categories = card.cashback_categories
    ? card.cashback_categories.split(',').map((c) => c.trim()).filter(Boolean)
    : [];

  return (
    <main className="main-container">
      <div className={styles.breadcrumbs}>
        <Link to="/">Главная</Link> / <Link to="/catalog">Каталог</Link> /{' '}
        <span>{card.name}</span>
      </div>

      <div className={styles.cardSheet}>
        <div className={styles.topGrid}>
          <div>
            <div className={styles.bankHeader}>
              <BankLogo imageUrl={card.image_url} bankName={card.bank_name} />
              <span className={styles.bankName}>{card.bank_name}</span>
              <span className={styles.typeBadge}>
                {cardTypeLabels[card.card_type] ?? card.card_type}
              </span>
              {card.badge && (
                <span
                  className={styles.promoBadge}
                  style={{ backgroundColor: card.badge.bg_color, color: card.badge.text_color }}
                >
                  {card.badge.name}
                </span>
              )}
            </div>

            <h1 className={styles.title}>{card.name}</h1>

            {card.promo_text && (
              <div className={`${styles.promoBox} ${isLastDay ? styles.promoBoxUrgent : ''}`}>
                🎁 {card.promo_text}
                {formattedDate &&
                  (isLastDay ? (
                    <div className={styles.urgentTag}>🔥 Последний день акции!</div>
                  ) : (
                    <div className={styles.promoDate}>Действует до {formattedDate}</div>
                  ))}
              </div>
            )}

            <div className={styles.actionsRow}>
              <a
                href={card.apply_url}
                target="_blank"
                rel="noopener noreferrer"
                className={styles.ctaBtn}
              >
                Оформить карту онлайн
              </a>
              <button
                type="button"
                className={`${styles.secondaryBtn} ${isFavorite ? styles.activeBtn : ''}`}
                onClick={() => toggleFavorite(card.id)}
              >
                {isFavorite ? '❤️ В избранном' : '🤍 В избранное'}
              </button>
              <button
                type="button"
                className={`${styles.secondaryBtn} ${isCompared ? styles.activeBtn : ''}`}
                onClick={() => toggleCompare(card.id)}
              >
                ⚖️ {isCompared ? 'В сравнении' : 'Сравнить'}
              </button>
            </div>
          </div>

          {card.card_image_url && (
            <div className={styles.coverWrapper}>
              <img src={card.card_image_url} alt={card.name} className={styles.coverImg} />
            </div>
          )}
        </div>

        <h2 className={styles.sectionTitle}>Подробные условия и тарифы</h2>
        <div className={styles.tableBox}>
          <div className={styles.row}>
            <span>Максимальный кэшбэк</span>
            <strong>{card.cashback_percent}%</strong>
          </div>
          <div className={styles.row}>
            <span>Стоимость обслуживания</span>
            <strong>{card.annual_fee === 0 ? 'Бесплатно' : `${card.annual_fee} ₽/год`}</strong>
          </div>
          {card.grace_period > 0 && (
            <div className={styles.row}>
              <span>Льготный период без процентов</span>
              <strong>до {card.grace_period} дней</strong>
            </div>
          )}
          {card.interest_rate > 0 && (
            <div className={styles.row}>
              <span>Процент на остаток по счёту</span>
              <strong>до {card.interest_rate}% годовых</strong>
            </div>
          )}
          {card.extra_conditions?.map((cond, idx) => (
            <div key={idx} className={styles.row}>
              <span>{cond.label}</span>
              <strong>{cond.value}</strong>
            </div>
          ))}
          <div className={styles.row}>
            <span>География оформления</span>
            <strong>
              {card.availability_mode === 'all'
                ? 'Вся Россия'
                : card.availability_mode === 'include'
                  ? `Только: ${card.regions.map((r) => r.name).join(', ')}`
                  : `Вся Россия, кроме: ${card.regions.map((r) => r.name).join(', ')}`}
            </strong>
          </div>
        </div>

        {categories.length > 0 && (
          <>
            <h2 className={styles.sectionTitle}>Категории кэшбэка</h2>
            <div className={styles.chips}>
              {categories.map((cat) => (
                <span key={cat} className={styles.chip}>
                  {getCategoryIcon(cat)} {cat}
                </span>
              ))}
            </div>
          </>
        )}

        {card.description && (
          <>
            <h2 className={styles.sectionTitle}>Описание и особенности карты</h2>
            <p className={styles.description}>{card.description}</p>
          </>
        )}
      </div>
    </main>
  );
}
