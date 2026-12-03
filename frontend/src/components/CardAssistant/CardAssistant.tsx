import { useMemo, useState } from 'react';
import { useAppContext } from '../../context/AppContext';
import type { BankCard } from '../../types/card';
import { BankLogo } from '../BankLogo/BankLogo';
import styles from './CardAssistant.module.css';

interface CardAssistantProps {
  cards: BankCard[];
  onOpenCard: (card: BankCard) => void;
  onClose?: () => void;
}

type CardTypeAnswer = 'debit' | 'credit' | 'any';
type GoalAnswer = 'cashback' | 'free' | 'grace_or_rate' | 'promo';
type CategoryAnswer = 'food' | 'auto' | 'travel' | 'all';
type FeeAnswer = 'strict_free' | 'flexible';

interface QuizAnswers {
  cardType: CardTypeAnswer | null;
  goal: GoalAnswer | null;
  category: CategoryAnswer | null;
  fee: FeeAnswer | null;
}

interface StepConfig<K extends keyof QuizAnswers> {
  key: K;
  question: string;
  options: { value: NonNullable<QuizAnswers[K]>; icon: string; title: string; desc: string }[];
}

const STEPS: [
  StepConfig<'cardType'>,
  StepConfig<'goal'>,
  StepConfig<'category'>,
  StepConfig<'fee'>,
] = [
  {
    key: 'cardType',
    question: '1. Какой тип карты вы рассматриваете?',
    options: [
      { value: 'debit', icon: '💳', title: 'Дебетовая карта', desc: 'Для зарплаты, покупок и кэшбэка' },
      { value: 'credit', icon: '🏦', title: 'Кредитная карта', desc: 'Запас денег без % и крупные покупки' },
      { value: 'any', icon: '✨', title: 'Пока не решил(а)', desc: 'Сравнить лучшие из всех категорий' },
    ],
  },
  {
    key: 'goal',
    question: '2. Что для вас важнее всего в карте?',
    options: [
      { value: 'cashback', icon: '🛍️', title: 'Высокий кэшбэк', desc: 'Возврат рублями или бонусами с трат' },
      { value: 'free', icon: '💸', title: 'Без лишних комиссий', desc: 'Бесплатное обслуживание без условий' },
      { value: 'grace_or_rate', icon: '⏳', title: 'Льготный период / %', desc: 'Дольше без % или доход на остаток' },
      { value: 'promo', icon: '🎁', title: 'Приветственные бонусы', desc: 'Акции и подарки новым клиентам' },
    ],
  },
  {
    key: 'category',
    question: '3. На что уходит большая часть расходов?',
    options: [
      { value: 'food', icon: '🛒', title: 'Супермаркеты и кафе', desc: 'Продукты, доставка еды и рестораны' },
      { value: 'auto', icon: '⛽', title: 'Авто, АЗС и такси', desc: 'Топливо, каршеринг и транспорт' },
      { value: 'travel', icon: '✈️', title: 'Путешествия и отели', desc: 'Авиабилеты, ж/д, жильё и мили' },
      { value: 'all', icon: '🌐', title: 'На всё понемногу', desc: 'Универсальный кэшбэк на любые покупки' },
    ],
  },
  {
    key: 'fee',
    question: '4. Насколько критично бесплатное обслуживание?',
    options: [
      { value: 'strict_free', icon: '✅', title: 'Только 0 ₽ в год', desc: 'Не хочу платить за содержание карты' },
      { value: 'flexible', icon: '⚖️', title: 'Готов платить за выгоду', desc: 'Если кэшбэк или бонусы это окупают' },
    ],
  },
];

const CATEGORY_KEYWORDS: Record<Exclude<CategoryAnswer, 'all'>, string[]> = {
  food: ['супермаркет', 'продукт', 'еда', 'кафе', 'ресторан', 'доставк'],
  auto: ['азс', 'авто', 'такси', 'транспорт', 'топлив', 'парковк'],
  travel: ['путешеств', 'авиа', 'отел', 'мил', 'билет', 'жд', 'туризм'],
};

function isCardAvailableInRegion(card: BankCard, regionId: number | null): boolean {
  if (regionId === null || card.availability_mode === 'all') return true;
  const regionIds = card.regions.map((r) => r.id);
  if (card.availability_mode === 'include') return regionIds.includes(regionId);
  if (card.availability_mode === 'exclude') return !regionIds.includes(regionId);
  return true;
}

export function CardAssistant({ cards, onOpenCard, onClose }: CardAssistantProps) {
  const { selectedRegionId, compareIds, toggleCompare } = useAppContext();
  const [step, setStep] = useState<number>(1);
  const [answers, setAnswers] = useState<QuizAnswers>({
    cardType: null,
    goal: null,
    category: null,
    fee: null,
  });

  const handleSelect = <K extends keyof QuizAnswers>(key: K, value: QuizAnswers[K]) => {
    setAnswers((prev) => ({ ...prev, [key]: value }));
    setStep((prev) => prev + 1);
  };

  const handleReset = () => {
    setAnswers({ cardType: null, goal: null, category: null, fee: null });
    setStep(1);
  };

  const topCards = useMemo(() => {
    if (step !== 5) return [];

    const regionalCards = cards.filter((c) => isCardAvailableInRegion(c, selectedRegionId));
    const typeFiltered =
      answers.cardType && answers.cardType !== 'any'
        ? regionalCards.filter((c) => c.card_type.toLowerCase() === answers.cardType)
        : regionalCards;
    const candidates = typeFiltered.length > 0 ? typeFiltered : regionalCards;

    return candidates
      .map((card) => {
        let score = 30;
        const reasons: string[] = [];

        if (card.annual_fee === 0) {
          score += answers.fee === 'strict_free' ? 30 : 15;
          reasons.push('Бесплатное обслуживание');
        } else if (answers.fee === 'strict_free') {
          score -= 25;
        }

        if (answers.goal === 'cashback') {
          score += Math.min(card.cashback_percent * 3, 25);
          if (card.cashback_percent > 0) reasons.push(`Кэшбэк до ${card.cashback_percent}%`);
        } else if (answers.goal === 'free' && card.annual_fee === 0) {
          score += 20;
        } else if (answers.goal === 'grace_or_rate') {
          if (card.grace_period > 0) {
            score += Math.min(Math.round(card.grace_period / 10), 25);
            reasons.push(`Без % до ${card.grace_period} дн.`);
          }
          if (card.interest_rate > 0) {
            score += Math.min(card.interest_rate * 1.5, 20);
            reasons.push(`До ${card.interest_rate}% на остаток`);
          }
        } else if (answers.goal === 'promo' && card.promo_text) {
          score += 25;
          reasons.push('Есть спецакция');
        }

        const haystack = `${card.cashback_categories ?? ''} ${card.description ?? ''}`.toLowerCase();
        if (answers.category && answers.category !== 'all') {
          if (CATEGORY_KEYWORDS[answers.category].some((kw) => haystack.includes(kw))) {
            score += 25;
            reasons.push('Повышенный кэшбэк в вашей категории');
          }
        } else if (answers.category === 'all' && card.cashback_percent >= 1) {
          score += 15;
          if (!reasons.some((r) => r.includes('Кэшбэк'))) {
            reasons.push(`Кэшбэк ${card.cashback_percent}%`);
          }
        }

        if (card.is_featured) score += 5;
        if (card.promo_text && reasons.length < 3 && !reasons.includes('Есть спецакция')) {
          reasons.push(card.promo_text);
        }

        return {
          card,
          score,
          matchPercent: Math.max(40, Math.min(99, Math.round(score))),
          reasons: reasons.slice(0, 3),
        };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 3);
  }, [step, cards, selectedRegionId, answers]);

  const currentStepConfig = step <= 4 ? STEPS[step - 1] : null;

  return (
    <section className={styles.assistantBox} aria-label="Помощник по подбору карты">
      <div className={styles.topBar}>
        <div>
          <span className={styles.badge}>✨ Умный подбор за 30 секунд</span>
          <h2 className={styles.title}>
            {step <= 4
              ? 'Подберём идеальную карту под ваши задачи'
              : 'Вот 3 карты, которые подходят вам лучше всего'}
          </h2>
        </div>

        <div className={styles.controls}>
          {step <= 4 && <span className={styles.stepIndicator}>Шаг {step} из 4</span>}
          {onClose && (
            <button type="button" className={styles.closeBtn} onClick={onClose} title="Свернуть">
              ✕
            </button>
          )}
        </div>
      </div>

      {step <= 4 && (
        <div className={styles.progressTrack}>
          <div className={styles.progressFill} style={{ width: `${(step / 4) * 100}%` }} />
        </div>
      )}

      {currentStepConfig && (
        <div className={styles.stepContent}>
          <p className={styles.question}>{currentStepConfig.question}</p>
          <div className={styles.optionsGrid}>
            {currentStepConfig.options.map((opt) => (
              <button
                key={opt.value}
                type="button"
                className={styles.optionCard}
                onClick={() => handleSelect(currentStepConfig.key, opt.value)}
              >
                <span className={styles.optionIcon}>{opt.icon}</span>
                <span className={styles.optionTitle}>{opt.title}</span>
                <span className={styles.optionDesc}>{opt.desc}</span>
              </button>
            ))}
          </div>
          {step > 1 && (
            <button type="button" className={styles.backBtn} onClick={() => setStep(step - 1)}>
              ← Назад
            </button>
          )}
        </div>
      )}

      {step === 5 && (
        <div className={styles.resultsContent}>
          {topCards.length === 0 ? (
            <p className={styles.emptyText}>
              По выбранным параметрам в вашем регионе карт не найдено. Попробуйте изменить условия.
            </p>
          ) : (
            <div className={styles.resultsGrid}>
              {topCards.map(({ card, matchPercent, reasons }, idx) => {
                const isCompared = compareIds.includes(card.id);
                return (
                  <div key={card.id} className={styles.resultCard}>
                    <div className={styles.resultHeader}>
                      <span className={styles.rankBadge}>#{idx + 1} Выбор</span>
                      <span className={styles.matchBadge}>Совпадение {matchPercent}%</span>
                    </div>

                    <div className={styles.bankRow}>
                      <BankLogo bankName={card.bank_name} imageUrl={''} />+
                      <div>
                      <div className={styles.cardName}>{card.name}</div>
                      </div>
                    </div>

                    <div className={styles.reasonsList}>
                      {reasons.map((reason) => (
                        <span key={reason} className={styles.reasonTag}>
                          ✓ {reason}
                        </span>
                      ))}
                    </div>

                    <div className={styles.resultActions}>
                      <button
                        type="button"
                        className={styles.detailsBtn}
                        onClick={() => onOpenCard(card)}
                      >
                        Подробнее
                      </button>
                      <button
                        type="button"
                        className={`${styles.compareBtn} ${isCompared ? styles.compareBtnActive : ''}`}
                        onClick={() => toggleCompare(card.id)}
                      >
                        {isCompared ? '⚖️ В сравнении' : '⚖️ Сравнить'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div className={styles.resultsFooter}>
            <button type="button" className={styles.restartBtn} onClick={handleReset}>
              ↻ Пройти подбор заново
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
