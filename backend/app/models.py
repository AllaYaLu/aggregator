from datetime import UTC, datetime

from sqlalchemy import (
    JSON,
    Boolean,
    Column,
    Date,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    String,
    Table,
    Text,
)
from sqlalchemy.orm import relationship

from .database import Base

card_regions = Table(
    "card_regions",
    Base.metadata,
    Column("card_id", Integer, ForeignKey("bank_cards.id", ondelete="CASCADE"), primary_key=True),
    Column("region_id", Integer, ForeignKey("regions.id", ondelete="CASCADE"), primary_key=True),
)


class Region(Base):
    __tablename__ = "regions"

    id = Column(Integer, primary_key=True, index=True)
    code = Column(String(10), unique=True, index=True, nullable=False)
    name = Column(String(150), unique=True, index=True, nullable=False)

    def __str__(self) -> str:
        return f"{self.name} ({self.code})"


class CardType(Base):
    __tablename__ = "card_types"

    id = Column(Integer, primary_key=True, index=True)
    slug = Column(String, unique=True, index=True, nullable=False)
    name = Column(String, nullable=False)
    icon = Column(String, nullable=True)


class CardBadge(Base):
    __tablename__ = "card_badges"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, unique=True, nullable=False)
    bg_color = Column(String, default="#8A2BE2", nullable=False)
    text_color = Column(String, default="#FFFFFF", nullable=False)

    cards = relationship("BankCard", back_populates="badge")

    def __str__(self) -> str:
        return self.name


class BankCard(Base):
    __tablename__ = "bank_cards"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, index=True, nullable=False)
    bank_name = Column(String, index=True, nullable=False)
    card_type = Column(String, index=True, nullable=False)

    badge_id = Column(Integer, ForeignKey("card_badges.id", ondelete="SET NULL"), nullable=True)
    badge = relationship("CardBadge", back_populates="cards")

    annual_fee = Column(Integer, default=0)
    cashback_percent = Column(Float, default=0.0)
    interest_rate = Column(Float, default=0.0)
    grace_period = Column(Integer, default=0)
    cashback_categories = Column(String, nullable=True)
    description = Column(Text, nullable=True)

    promo_text = Column(String, nullable=True)
    promo_until = Column(Date, nullable=True)

    extra_conditions = Column(JSON, default=list, nullable=True)

    # Гео-доступность: "all" | "include" | "exclude"
    availability_mode = Column(String(20), default="all", nullable=False)
    regions = relationship("Region", secondary=card_regions)

    is_featured = Column(Boolean, default=True, nullable=False)
    sort_order = Column(Integer, default=100, nullable=False)

    apply_url = Column(String, nullable=False)
    image_url = Column(String, nullable=True)
    card_image_url = Column(String, nullable=True)

    image_file = None
    card_image_file = None

    def __str__(self) -> str:
        return f"{self.bank_name} — {self.name}"


user_favorite_cards = Table(
    "user_favorite_cards",
    Base.metadata,
    Column("user_id", Integer, ForeignKey("users.id", ondelete="CASCADE"), primary_key=True),
    Column("card_id", Integer, ForeignKey("bank_cards.id", ondelete="CASCADE"), primary_key=True),
)


user_compare_cards = Table(
    "user_compare_cards",
    Base.metadata,
    Column("user_id", Integer, ForeignKey("users.id", ondelete="CASCADE"), primary_key=True),
    Column("card_id", Integer, ForeignKey("bank_cards.id", ondelete="CASCADE"), primary_key=True),
)


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String(255), unique=True, index=True, nullable=False)
    hashed_password = Column(String(255), nullable=False)
    full_name = Column(String(150), nullable=False)
    bio = Column(String(300), nullable=True)  # Короткая подпись автора (например: "Финансовый аналитик")
    avatar_url = Column(String(500), nullable=True)
    preferred_region_id = Column(Integer, ForeignKey("regions.id", ondelete="SET NULL"), nullable=True)

    # Роли: "user" | "author" | "admin"
    role = Column(String(20), default="user", nullable=False)
    is_active = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime, default=lambda: datetime.now(UTC), nullable=False)

    favorite_cards = relationship("BankCard", secondary=user_favorite_cards)
    compare_cards = relationship("BankCard", secondary=user_compare_cards)
    articles = relationship("Article", back_populates="author", cascade="all, delete-orphan")
    comments = relationship("Comment", back_populates="author", cascade="all, delete-orphan")

    def __str__(self) -> str:
        return f"{self.full_name} ({self.email}) [{self.role}]"


class Article(Base):
    __tablename__ = "articles"

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String(250), nullable=False)
    slug = Column(String(280), unique=True, index=True, nullable=False)
    excerpt = Column(String(500), nullable=True)  # Краткий анонс для карточки в ленте
    content = Column(Text, nullable=False)  # HTML-контент из редактора (с картинками и графиками)
    cover_url = Column(String(500), nullable=True)
    category = Column(String(80), default="Обзоры карт", nullable=False)

    is_published = Column(Boolean, default=False, nullable=False)
    views_count = Column(Integer, default=0, nullable=False)

    author_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    author = relationship("User", back_populates="articles")

    comments = relationship(
        "Comment",
        back_populates="article",
        cascade="all, delete-orphan",
        order_by="Comment.created_at.asc()",
    )

    created_at = Column(DateTime, default=lambda: datetime.now(UTC), nullable=False)
    updated_at = Column(
        DateTime,
        default=lambda: datetime.now(UTC),
        onupdate=lambda: datetime.now(UTC),
        nullable=False,
    )

    def __str__(self) -> str:
        status_label = "Опубликована" if self.is_published else "Черновик"
        return f"{self.title} [{status_label}]"


class Comment(Base):
    __tablename__ = "comments"

    id = Column(Integer, primary_key=True, index=True)
    content = Column(Text, nullable=False)

    article_id = Column(Integer, ForeignKey("articles.id", ondelete="CASCADE"), nullable=False)
    article = relationship("Article", back_populates="comments")

    author_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    author = relationship("User", back_populates="comments")

    created_at = Column(DateTime, default=lambda: datetime.now(UTC), nullable=False)

    def __str__(self) -> str:
        return f"Комментарий #{self.id} к статье #{self.article_id}"
