import { useEffect, useMemo, useState } from 'react';
import { CardItem } from './components/CardItem/CardItem';
import { FiltersPanel } from './components/FiltersPanel/FiltersPanel';
import { Header } from './components/Header/Header';
import type { BankCard, CardTypeOption } from './types/card';

const API_URL = import.meta.env.VITE_API_URL ?? '';

export function App() {
  const [cards, setCards] = useState<BankCard[]>([]);
  const [cardTypes, setCardTypes] = useState<CardTypeOption[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const [cardType, setCardType] = useState<string>('');
  const [freeOnly, setFreeOnly] = useState<boolean>(false);
  const [minCashback, setMinCashback] = useState<string>('');

  useEffect(() => {
    const fetchCardTypes = async () => {
      try {
        const response = await fetch(`${API_URL}/api/card-types`);
        if (response.ok) {
          const data: CardTypeOption[] = await response.json();
          setCardTypes(data);
        }
      } catch {
        setCardTypes([
          { slug: 'debit', name: 'Дебетовая' },
          { slug: 'credit', name: 'Кредитная' },
        ]);
      }
    };

    fetchCardTypes();
  }, []);

  const cardTypeLabels = useMemo(() => {
    const map: Record<string, string> = {};
    for (const item of cardTypes) {
      map[item.slug] = item.name;
    }
    return map;
  }, [cardTypes]);

  useEffect(() => {
    const fetchCards = async () => {
      setLoading(true);
      setError(null);

      try {
        const params = new URLSearchParams();
        if (cardType) params.append('card_type', cardType);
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
  }, [cardType, freeOnly, minCashback]);

  const handleResetFilters = () => {
    setCardType('');
    setFreeOnly(false);
    setMinCashback('');
  };

  return (
    <div>
      <Header />

      <main className="main-container">
        <h1>Подбор банковских карт</h1>

        <FiltersPanel
          cardTypes={cardTypes}
          cardType={cardType}
          onCardTypeChange={setCardType}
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
            />
          ))}
        </div>
      </main>
    </div>
  );
}

export default App;
