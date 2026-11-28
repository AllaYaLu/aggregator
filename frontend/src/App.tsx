import { useEffect, useMemo, useState } from 'react';
import { CardItem } from './components/CardItem/CardItem';
import { CardModal } from './components/CardModal/CardModal';
import { FiltersPanel } from './components/FiltersPanel/FiltersPanel';
import { Header } from './components/Header/Header';
import type { BankCard, CardTypeOption } from './types/card';

const API_URL = import.meta.env.VITE_API_URL ?? '';

function loadIdsFromStorage(key: string): number[] {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function App() {
  const [cards, setCards] = useState<BankCard[]>([]);
  const [cardTypes, setCardTypes] = useState<CardTypeOption[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Фильтры
  const [search, setSearch] = useState<string>('');
  const [cardType, setCardType] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<string>('');
  const [freeOnly, setFreeOnly] = useState<boolean>(false);
  const [minCashback, setMinCashback] = useState<string>('');

  // Избранное, Сравнение и Модальное окно
  const [favoriteIds, setFavoriteIds] = useState<number[]>(() =>
    loadIdsFromStorage('naidu_favorites')
  );
  const [compareIds, setCompareIds] = useState<number[]>(() =>
    loadIdsFromStorage('naidu_compare')
  );
  const [selectedCard, setSelectedCard] = useState<BankCard | null>(null);

  useEffect(() => {
    localStorage.setItem('naidu_favorites', JSON.stringify(favoriteIds));
  }, [favoriteIds]);

  useEffect(() => {
    localStorage.setItem('naidu_compare', JSON.stringify(compareIds));
  }, [compareIds]);

  const toggleFavorite = (id: number) => {
    setFavoriteIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleCompare = (id: number) => {
    setCompareIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  useEffect(() => {
    const fetchDictionaries = async () => {
      try {
        const [typesRes, catsRes] = await Promise.all([
          fetch(`${API_URL}/api/card-types`),
          fetch(`${API_URL}/api/categories`),
        ]);
        if (typesRes.ok) {
          setCardTypes(await typesRes.json());
        }
        if (catsRes.ok) {
          setCategories(await catsRes.json());
        }
      } catch {
        setCardTypes([
          { slug: 'debit', name: 'Дебетовая', icon: '💳' },
          { slug: 'credit', name: 'Кредитная', icon: '💰' },
        ]);
      }
    };

    fetchDictionaries();
  }, []);

  const cardTypeLabels = useMemo(() => {
    const map: Record<string, string> = {};
    for (const item of cardTypes) {
      map[item.slug] = item.icon ? `${item.icon} ${item.name}` : item.name;
    }
    return map;
  }, [cardTypes]);

  useEffect(() => {
    const fetchCards = async () => {
      setLoading(true);
      setError(null);

      try {
        const params = new URLSearchParams();
        if (search.trim()) params.append('search', search.trim());
        if (cardType) params.append('card_type', cardType);
        if (selectedCategory) params.append('category', selectedCategory);
        if (freeOnly) params.append('free_only', 'true');
        if (minCashback) params.append('min_cashback', minCashback);

        const response = await fetch(`${API_URL}/api/cards?${params.toString()}`);
        if (!response.ok) {
          throw new Error('Не удалось загрузить предложения банков');
        }

        const data: BankCard[] = await response.json();
        setCards(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Ошибка соединения с сервером');
      } finally {
        setLoading(false);
      }
    };

    fetchCards();
  }, [search, cardType, selectedCategory, freeOnly, minCashback]);

  const handleResetFilters = () => {
    setSearch('');
    setCardType('');
    setSelectedCategory('');
    setFreeOnly(false);
    setMinCashback('');
  };

  return (
    <div>
      <Header favoritesCount={favoriteIds.length} compareCount={compareIds.length} />

      <main className="main-container">
        <h1>Подбор банковских карт</h1>

        <FiltersPanel
          search={search}
          onSearchChange={setSearch}
          cardTypes={cardTypes}
          cardType={cardType}
          onCardTypeChange={setCardType}
          categories={categories}
          selectedCategory={selectedCategory}
          onCategoryChange={setSelectedCategory}
          minCashback={minCashback}
          onMinCashbackChange={setMinCashback}
          freeOnly={freeOnly}
          onFreeOnlyChange={setFreeOnly}
        />

        {loading && <div className="status-box">Загружаем актуальные предложения...</div>}

        {error && (
          <div className="status-box" style={{ color: '#c0392b' }}>
            {error}. Убедитесь, что бэкенд запущен.
          </div>
        )}

        {!loading && !error && cards.length === 0 && (
          <div className="status-box">
            <p>По выбранным фильтрам карт не найдено.</p>
            <button className="reset-btn" onClick={handleResetFilters}>
              Сбросить фильтры
            </button>
          </div>
        )}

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
              onOpenDetails={setSelectedCard}
            />
          ))}
        </div>
      </main>

      <CardModal
        card={selectedCard}
        typeLabel={
          selectedCard ? cardTypeLabels[selectedCard.card_type] ?? selectedCard.card_type : ''
        }
        isFavorite={selectedCard ? favoriteIds.includes(selectedCard.id) : false}
        isCompared={selectedCard ? compareIds.includes(selectedCard.id) : false}
        onToggleFavorite={toggleFavorite}
        onToggleCompare={toggleCompare}
        onClose={() => setSelectedCard(null)}
      />
    </div>
  );
}

export default App;
