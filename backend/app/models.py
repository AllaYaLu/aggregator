from sqlalchemy import JSON, Boolean, Column, Date, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import relationship

from .database import Base


class CardType(Base):
    __tablename__ = "card_types"

    id = Column(Integer, primary_key=True, index=True)
    slug = Column(String, unique=True, index=True, nullable=False)
    name = Column(String, nullable=False)
    icon = Column(String, nullable=True)  # Например: 🚗, ✈️, 💳


class CardBadge(Base):
    __tablename__ = "card_badges"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, unique=True, nullable=False)  # Например: TOP, NEW, ХИТ
    bg_color = Column(String, default="#8A2BE2", nullable=False)  # Цвет фона (HEX)
    text_color = Column(String, default="#FFFFFF", nullable=False)  # Цвет текста (HEX)

    cards = relationship("BankCard", back_populates="badge")

    def __str__(self) -> str:
        return self.name


class BankCard(Base):
    __tablename__ = "bank_cards"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, index=True, nullable=False)
    bank_name = Column(String, index=True, nullable=False)
    card_type = Column(String, index=True, nullable=False)

    # Бэйдж (один главный на карту, опционально)
    badge_id = Column(Integer, ForeignKey("card_badges.id", ondelete="SET NULL"), nullable=True)
    badge = relationship("CardBadge", back_populates="cards")

    # Основные и расширенные финансовые условия
    annual_fee = Column(Integer, default=0)
    cashback_percent = Column(Float, default=0.0)
    interest_rate = Column(Float, default=0.0)  # Процент на остаток
    grace_period = Column(Integer, default=0)  # Льготный период (дней)
    cashback_categories = Column(String, nullable=True)  # Категории через запятую
    description = Column(Text, nullable=True)  # Подробное описание для модального окна

    # Временная акция
    promo_text = Column(String, nullable=True)
    promo_until = Column(Date, nullable=True)

    # Динамические доп. условия: [{"label": "...", "value": "...", "is_highlighted": true}]
    extra_conditions = Column(JSON, default=list, nullable=True)

    # Управление витриной
    is_featured = Column(Boolean, default=True, nullable=False)
    sort_order = Column(Integer, default=100, nullable=False)

    # Медиа и ссылка
    apply_url = Column(String, nullable=False)
    image_url = Column(String, nullable=True)
    card_image_url = Column(String, nullable=True)

    # Виртуальные атрибуты для FileField в SQLAdmin
    image_file = None
    card_image_file = None

    def __str__(self) -> str:
        return f"{self.bank_name} — {self.name}"
