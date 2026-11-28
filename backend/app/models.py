from sqlalchemy import Column, Float, Integer, String

from .database import Base


class CardType(Base):
    __tablename__ = "card_types"

    id = Column(Integer, primary_key=True, index=True)
    slug = Column(String, unique=True, index=True, nullable=False)  # Напр. "debit", "installment"
    name = Column(String, nullable=False)  # Напр. "Дебетовая", "Карта рассрочки"


class BankCard(Base):
    __tablename__ = "bank_cards"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, index=True, nullable=False)        # Название (напр. "Tinkoff Black")
    bank_name = Column(String, index=True, nullable=False)   # Банк (напр. "Т-Банк")
    card_type = Column(String, index=True, nullable=False)   # "debit" или "credit"
    annual_fee = Column(Integer, default=0)                  # Обслуживание в год (0 = бесплатно)
    cashback_percent = Column(Float, default=0.0)            # Максимальный кэшбэк (%)
    image_url = Column(String, nullable=True)                # Логотип банка
    card_image_url = Column(String, nullable=True)           # Обложка самой карты
    apply_url = Column(String, nullable=False)
    image_file = None
    card_image_file = None