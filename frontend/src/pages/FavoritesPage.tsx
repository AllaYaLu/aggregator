import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CardItem } from '../components/CardItem/CardItem';
import { API_URL, useAppContext } from '../context/AppContext';
import type { BankCard } from '../types/card';

export function FavoritesPage() {
  const navigate = useNavigate();
  const { cardTypeLabels, favoriteIds, compareIds, toggleFavorite, toggleCompare } =
    useAppContext();

  const [cards, setCards] = useState<BankCard[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    const loadFavorites = async () => {
      if (favoriteIds.length === 0) {
        setCards([]);
        setLoading(false);
        return;
      }
      setLoading(true);
      try {
        const res = await fetch(`${API_URL}/api/cards`);
        if (res.ok) {
          const all: BankCard[] = await res.json();
          setCards(all.filter((c) => favoriteIds.includes(c.id)));
        }
      } finally {
        setLoading(false);
      }
    };

    loadFavorites();
  }, [favoriteIds]);

  return (
    <main className="main-container">
      <h1>Избранные карты ({cards.length})</h1>

      {loading ? (
        <div className="status-box">Загружаем избранные карты...</div>
      ) : cards.length === 0 ? (
        <div className="status-box">
          <p>В избранном пока нет ни одной карты. Нажмите «🤍» на понравившейся карте!</p>
          <Link to="/catalog" className="reset-btn">
            Перейти в каталог карт
          </Link>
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
