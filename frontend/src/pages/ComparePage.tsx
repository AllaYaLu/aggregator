import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BankLogo } from '../components/BankLogo/BankLogo';
import { API_URL, useAppContext } from '../context/AppContext';
import type { BankCard } from '../types/card';
import styles from './ComparePage.module.css';

export function ComparePage() {
  const { cardTypeLabels, compareIds, toggleCompare, clearCompare } = useAppContext();
  const [cards, setCards] = useState<BankCard[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    const loadCompared = async () => {
      if (compareIds.length === 0) {
        setCards([]);
        setLoading(false);
        return;
      }
      setLoading(true);
      try {
        const res = await fetch(`${API_URL}/api/cards`);
        if (res.ok) {
          const all: BankCard[] = await res.json();
          setCards(all.filter((c) => compareIds.includes(c.id)));
        }
      } finally {
        setLoading(false);
      }
    };

    loadCompared();
  }, [compareIds]);

  return (
    <main className="main-container">
      <div className={styles.headerRow}>
        <h1 style={{ margin: 0 }}>Сравнение карт ({cards.length})</h1>
        {cards.length > 0 && (
          <button type="button" className={styles.clearBtn} onClick={clearCompare}>
            Очистить список
          </button>
        )}
      </div>

      {loading ? (
        <div className="status-box">Загружаем карты для сравнения...</div>
      ) : cards.length === 0 ? (
        <div className="status-box">
          <p>Список сравнения пуст. Нажмите «⚖️» на карточках, чтобы сравнить условия.</p>
          <Link to="/catalog" className="reset-btn">
            Выбрать карты в каталоге
          </Link>
        </div>
      ) : (
        <>
          {cards.length === 1 && (
            <div className={styles.hintBanner}>
              <span>💡 Добавьте ещё хотя бы одну карту, чтобы сравнить их условия бок о бок.</span>
              <Link to="/catalog" className={styles.hintLink}>
                + Выбрать вторую карту →
              </Link>
            </div>
          )}

          <div className={styles.tableWrapper}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th className={styles.paramCol}>Параметр</th>
                  {cards.map((card) => (
                    <th key={card.id} className={styles.cardCol}>
                      <div className={styles.cardHead}>
                        <button
                          type="button"
                          className={styles.removeBtn}
                          onClick={() => toggleCompare(card.id)}
                          title="Убрать из сравнения"
                        >
                          ✕
                        </button>
                        <BankLogo imageUrl={card.image_url} bankName={card.bank_name} />
                        <div className={styles.bank}>{card.bank_name}</div>
                        <Link to={`/cards/${card.id}`} className={styles.cardLink}>
                          {card.name}
                        </Link>
                        <a
                          href={card.apply_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={styles.ctaBtn}
                        >
                          Оформить
                        </a>
                      </div>
                    </th>
                  ))}
                  {cards.length === 1 && (
                    <th className={styles.addCardCol}>
                      <Link to="/catalog" className={styles.addCardSlot}>
                        <span className={styles.addPlusIcon}>+</span>
                        <span>Добавить вторую карту</span>
                      </Link>
                    </th>
                  )}
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className={styles.paramCell}>Тип карты</td>
                  {cards.map((c) => (
                    <td key={c.id} className={styles.cardCol}>
                      {cardTypeLabels[c.card_type] ?? c.card_type}
                    </td>
                  ))}
                  {cards.length === 1 && <td className={styles.addCardCol} />}
                </tr>
                <tr>
                  <td className={styles.paramCell}>Максимальный кэшбэк</td>
                  {cards.map((c) => (
                    <td key={c.id} className={styles.cardCol}>
                      <strong>{c.cashback_percent}%</strong>
                    </td>
                  ))}
                  {cards.length === 1 && <td className={styles.addCardCol} />}
                </tr>
                <tr>
                  <td className={styles.paramCell}>Обслуживание</td>
                  {cards.map((c) => (
                    <td key={c.id} className={styles.cardCol}>
                      <strong>{c.annual_fee === 0 ? 'Бесплатно' : `${c.annual_fee} ₽/год`}</strong>
                    </td>
                  ))}
                  {cards.length === 1 && <td className={styles.addCardCol} />}
                </tr>
                <tr>
                  <td className={styles.paramCell}>Льготный период</td>
                  {cards.map((c) => (
                    <td key={c.id} className={styles.cardCol}>
                      {c.grace_period > 0 ? `до ${c.grace_period} дн.` : '—'}
                    </td>
                  ))}
                  {cards.length === 1 && <td className={styles.addCardCol} />}
                </tr>
                <tr>
                  <td className={styles.paramCell}>Процент на остаток</td>
                  {cards.map((c) => (
                    <td key={c.id} className={styles.cardCol}>
                      {c.interest_rate > 0 ? `до ${c.interest_rate}%` : '—'}
                    </td>
                  ))}
                  {cards.length === 1 && <td className={styles.addCardCol} />}
                </tr>
                <tr>
                  <td className={styles.paramCell}>Категории кэшбэка</td>
                  {cards.map((c) => (
                    <td key={c.id} className={styles.cardCol}>
                      {c.cashback_categories || '—'}
                    </td>
                  ))}
                  {cards.length === 1 && <td className={styles.addCardCol} />}
                </tr>
                <tr>
                  <td className={styles.paramCell}>Дополнительные условия</td>
                  {cards.map((c) => (
                    <td key={c.id} className={styles.cardCol}>
                      {c.extra_conditions?.length > 0 ? (
                        <ul className={styles.condList}>
                          {c.extra_conditions.map((ec, i) => (
                            <li key={i}>
                              {ec.label}: <strong>{ec.value}</strong>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        '—'
                      )}
                    </td>
                  ))}
                  {cards.length === 1 && <td className={styles.addCardCol} />}
                </tr>
              </tbody>
            </table>
          </div>
        </>
      )}
    </main>
  );
}
