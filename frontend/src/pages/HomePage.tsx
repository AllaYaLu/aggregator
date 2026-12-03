import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CardItem } from '../components/CardItem/CardItem';
import { CardModal } from '../components/CardModal/CardModal';
import { CardAssistant } from '../components/CardAssistant/CardAssistant';
import { FiltersPanel } from '../components/FiltersPanel/FiltersPanel';
import { API_URL, useAppContext } from '../context/AppContext';
import type { BankCard } from '../types/card';

export function HomePage() {
  const {
    selectedRegionId,
    cardTypes,
    cardTypeLabels,
    categories,
    favoriteIds,
    compareIds,
    toggleFavorite,
    toggleCompare,
  } = useAppContext();

  const [cards, setCards] = useState<BankCard[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState<string>('');
  const [cardType, setCardType] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<string>('');
  const [freeOnly, setFreeOnly] = useState<boolean>(false);
  const [minCashback, setMinCashback] = useState<string>('');

  const [selectedCard, setSelectedCard] = useState<BankCard | null>(null);
  const [allCards, setAllCards] = useState<BankCard[]>([]);
  const [isAssistantOpen, setIsAssistantOpen] = useState<boolean>(true);

  useEffect(() => {
    const fetchFeatured = async () => {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams();
        params.append('featured_only', 'true');
        if (selectedRegionId !== null) params.append('region_id', String(selectedRegionId));
        if (search.trim()) params.append('search', search.trim());
        if (cardType) params.append('card_type', cardType);
        if (selectedCategory) params.append('category', selectedCategory);
        if (freeOnly) params.append('free_only', 'true');
        if (minCashback) params.append('min_cashback', minCashback);

        const response = await fetch(`${API_URL}/api/cards?${params.toString()}`);
        if (!response.ok) throw new Error('Не удалось загрузить предложения банков');
        setCards(await response.json());
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Ошибка соединения с сервером');
      } finally {
        setLoading(false);
      }
    };

    fetchFeatured();
  }, [selectedRegionId, search, cardType, selectedCategory, freeOnly, minCashback]);


  useEffect(() => {
    const params = new URLSearchParams();
    if (selectedRegionId !== null) params.append('region_id', String(selectedRegionId));

    fetch(`${API_URL}/api/cards?${params.toString()}`)
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => setAllCards(data))
      .catch(() => setAllCards([]));
  }, [selectedRegionId]);


  const handleResetFilters = () => {
    setSearch('');
    setCardType('');
    setSelectedCategory('');
    setFreeOnly(false);
    setMinCashback('');
  };

  return (
    <main className="main-container">
      {isAssistantOpen ? (
        <CardAssistant
          cards={allCards.length > 0 ? allCards : cards}
          onOpenCard={setSelectedCard}
          onClose={() => setIsAssistantOpen(false)}
        />
      ) : (
        <div style={{ marginBottom: '20px', display: 'flex', justifyContent: 'flex-end' }}>
          <button
            type="button"
            onClick={() => setIsAssistantOpen(true)}
            style={{
              background: '#f3e8ff',
              color: '#6b1fb1',
              border: '1px solid rgba(138, 43, 226, 0.25)',
              padding: '8px 16px',
              borderRadius: '10px',
              fontFamily: 'Manrope, sans-serif',
              fontSize: '13px',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            ✨ Открыть помощник по подбору карты
          </button>
        </div>
      )}

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px', marginBottom: '24px' }}>
        <h1 style={{ margin: 0 }}>Популярные банковские карты</h1>
        <Link
          to="/catalog"
          style={{
            background: '#f1e6ff',
            color: '#8A2BE2',
            padding: '10px 18px',
            borderRadius: '10px',
            textDecoration: 'none',
            fontWeight: 700,
            fontSize: '14px',
          }}
        >
          Смотреть весь каталог →
        </Link>
      </div>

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

      {loading && <div className="status-box">Загружаем популярные предложения...</div>}

      {error && (
        <div className="status-box" style={{ color: '#c0392b' }}>
          {error}. Убедитесь, что бэкенд запущен.
        </div>
      )}

      {!loading && !error && cards.length === 0 && (
        <div className="status-box">
          <p>По выбранным фильтрам в вашем регионе популярных карт не найдено.</p>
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
    </main>
  );
}
