import type { CardTypeOption } from '../../types/card';
import { getCategoryIcon } from '../../utils/categoryIcon';
import styles from './FiltersPanel.module.css';

interface FiltersPanelProps {
  search: string;
  onSearchChange: (value: string) => void;
  cardTypes: CardTypeOption[];
  cardType: string;
  onCardTypeChange: (value: string) => void;
  categories: string[];
  selectedCategory: string;
  onCategoryChange: (value: string) => void;
  minCashback: string;
  onMinCashbackChange: (value: string) => void;
  freeOnly: boolean;
  onFreeOnlyChange: (checked: boolean) => void;
}

export function FiltersPanel({
  search,
  onSearchChange,
  cardTypes,
  cardType,
  onCardTypeChange,
  categories,
  selectedCategory,
  onCategoryChange,
  minCashback,
  onMinCashbackChange,
  freeOnly,
  onFreeOnlyChange,
}: FiltersPanelProps) {
  return (
    <section className={styles.panel}>
      <div className={styles.group}>
        <label className={styles.label}>Быстрый поиск</label>
        <input
          type="text"
          className={styles.input}
          placeholder="Банк, карта или категория..."
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
        />
      </div>

      <div className={styles.group}>
        <label className={styles.label}>Тип карты</label>
        <select
          className={styles.input}
          value={cardType}
          onChange={(e) => onCardTypeChange(e.target.value)}
        >
          <option value="">Все карты</option>
          {cardTypes.map((type) => (
            <option key={type.slug} value={type.slug}>
              {type.icon ? `${type.icon} ` : ''}{type.name}
            </option>
          ))}
        </select>
      </div>

      <div className={styles.group}>
        <label className={styles.label}>Категория кэшбэка</label>
        <select
          className={styles.input}
          value={selectedCategory}
          onChange={(e) => onCategoryChange(e.target.value)}
        >
          <option value="">Все категории</option>
          {categories.map((cat) => (
            <option key={cat} value={cat}>
              {getCategoryIcon(cat)} {cat}
            </option>
          ))}
        </select>
      </div>

      <div className={styles.group}>
        <label className={styles.label}>Кэшбэк от (%)</label>
        <input
          type="number"
          className={styles.input}
          min="0"
          max="100"
          placeholder="Например, 5"
          value={minCashback}
          onChange={(e) => onMinCashbackChange(e.target.value)}
        />
      </div>

      <label className={styles.checkboxWrapper}>
        <input
          type="checkbox"
          className={styles.checkbox}
          checked={freeOnly}
          onChange={(e) => onFreeOnlyChange(e.target.checked)}
        />
        <span>Только бесплатное обслуживание</span>
      </label>
    </section>
  );
}
