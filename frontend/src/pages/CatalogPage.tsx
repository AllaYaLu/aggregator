import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CardItem } from '../components/CardItem/CardItem';
import { API_URL, useAppContext } from '../context/AppContext';
import type { BankCard } from '../types/card';
import { getCategoryIcon } from '../utils/categoryIcon';
import styles from './CatalogPage.module.css';

export function CatalogPage() {
  const navigate = useNavigate();
  const {
    selectedRegionId,
    cardTypes,
    cardTypeLabels,
    categories,
    banks,
    favoriteIds,
    compareIds,
    toggleFavorite,
    toggleCompare,
  } = useAppContext();

  const [cards, setCards] = useState<BankCard[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  // Расширенные фильтры каталога
  const [search, setSearch] = useState<string>('');
  const [cardType, setCardType] = useState<string>('');
  const [bankName, setBankName] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<string>('');
  const [minCashback, setMinCashback] = useState<string>('');
  const [minGrace, setMinGrace] = useState<string>('');
  const [minInterest, setMinInterest] = useState<string>('');
  const [freeOnly, setFreeOnly] = useState<boolean>(false);

  useEffect(() => {
    const fetchAllCards = async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (selectedRegionId !== null) params.append('region_id', String(selectedRegionId));
        if (search.trim()) params.append('search', search.trim());
        if (cardType) params.append('card_type', cardType);
        if (bankName) params.append('bank_name', bankName);
        if (selectedCategory) params.append('category', selectedCategory);
        if (minCashback) params.append('min_cashback', minCashback);
        if (minGrace) params.append('min_grace', minGrace);
        if (minInterest) params.append('min_interest', minInterest);
        if (freeOnly) params.append('free_only', 'true');

        const response = await fetch(`${API_URL}/api/cards?${params.toString()}`);
        if (response.ok) {
          setCards(await response.json());
        }
      } finally {
        setLoading(false);
      }
    };

    fetchAllCards();
  }, [
    selectedRegionId,
    search,
    cardType,
    bankName,
    selectedCategory,
    minCashback,
    minGrace,
    minInterest,
    freeOnly,
  ]);

  const handleReset = () => {
    setSearch('');
    setCardType('');
    setBankName('');
    setSelectedCategory('');
    setMinCashback('');
    setMinGrace('');
    setMinInterest('');
    setFreeOnly(false);
  };

  return (
    <main className="main-container">
      <h1>Каталог всех банковских карт</h1>

      <section className={styles.filterBox}>
        <div className={styles.grid}>
          <div className={styles.field}>
            <label className={styles.label}>Поиск</label>
            <input
              type="text"
              className={styles.input}
              placeholder="Название карты или банка..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div className={styles.field}>
            <label className={styles.label}>Тип карты</label>
            <select
              className={styles.input}
              value={cardType}
              onChange={(e) => setCardType(e.target.value)}
            >
              <option value="">Все типы</option>
              {cardTypes.map((t) => (
                <option key={t.slug} value={t.slug}>
                  {t.icon ? `${t.icon} ` : ''}{t.name}
                </option>
              ))}
            </select>
          </div>

          <div className={styles.field}>
            <label className={styles.label}>Банк</label>
            <select
              className={styles.input}
              value={bankName}
              onChange={(e) => setBankName(e.target.value)}
            >
              <option value="">Все банки</option>
              {banks.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </div>

          <div className={styles.field}>
            <label className={styles.label}>Категория кэшбэка</label>
            <select
              className={styles.input}
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
            >
              <option value="">Все категории</option>
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {getCategoryIcon(cat)} {cat}
                </option>
              ))}
            </select>
          </div>

          <div className={styles.field}>
            <label className={styles.label}>Кэшбэк от (%)</label>
            <input
              type="number"
              min="0"
              max="100"
              className={styles.input}
              placeholder="Напр. 5"
              value={minCashback}
              onChange={(e) => setMinCashback(e.target.value)}
            />
          </div>

          <div className={styles.field}>
            <label className={styles.label}>Льготный период от (дн.)</label>
            <input
              type="number"
              min="0"
              className={styles.input}
              placeholder="Напр. 100"
              value={minGrace}
              onChange={(e) => setMinGrace(e.target.value)}
            />
          </div>

          <div className={styles.field}>
            <label className={styles.label}>На остаток от (%)</label>
            <input
              type="number"
              min="0"
              max="100"
              className={styles.input}
              placeholder="Напр. 10"
              value={minInterest}
              onChange={(e) => setMinInterest(e.target.value)}
            />
          </div>

          <label className={styles.checkboxLabel}>
            <input
              type="checkbox"
              className={styles.checkbox}
              checked={freeOnly}
              onChange={(e) => setFreeOnly(e.target.checked)}
            />
            <span>Бесплатное обслуживание</span>
          </label>
        </div>

        <div className={styles.bottomBar}>
          <span className={styles.foundText}>
            Найдено предложений: <strong>{cards.length}</strong>
          </span>
          <button type="button" className={styles.clearBtn} onClick={handleReset}>
            Сбросить все фильтры
          </button>
        </div>
      </section>

      {loading ? (
        <div className="status-box">Загружаем каталог карт...</div>
      ) : cards.length === 0 ? (
        <div className="status-box">
          <p>По заданным параметрам карт не найдено.</p>
          <button className="reset-btn" onClick={handleReset}>
            Сбросить фильтры
          </button>
        </div>
      ) : (
        <div className="cards-grid">
          {cards.map((card) => (
            <CardItem
              key={card.id}
              card={card}
              typeLabel={cardTypeLabels[card.card_type] ?? card.card_type}
              isFavorite={favoriteIds.includes(card.id)}
              isCompared={compareIds.includes(card.id)}
              onToggleFavorite={toggleFavorite}
              onToggleCompare={toggleCompare}
              onOpenDetails={(c) => navigate(`/cards/${c.id}`)}
            />
          ))}
        </div>
      )}
    </main>
  );
}
