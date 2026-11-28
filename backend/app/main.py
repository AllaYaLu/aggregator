from datetime import date
from pathlib import Path

from fastapi import Depends, FastAPI, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from sqladmin import Admin
from sqlalchemy import inspect, or_, text
from sqlalchemy.orm import Session, joinedload

from . import models, schemas
from .admin import BankCardAdmin, CardBadgeAdmin, CardTypeAdmin
from .database import SessionLocal, engine, get_db

models.Base.metadata.create_all(bind=engine)


def ensure_schema_columns() -> None:
    inspector = inspect(engine)
    tables = inspector.get_table_names()

    if "card_types" in tables:
        ct_cols = {col["name"] for col in inspector.get_columns("card_types")}
        if "icon" not in ct_cols:
            with engine.begin() as conn:
                conn.execute(text("ALTER TABLE card_types ADD COLUMN icon VARCHAR"))

    if "bank_cards" in tables:
        bc_cols = {col["name"] for col in inspector.get_columns("bank_cards")}
        alter_statements = {
            "card_image_url": "ALTER TABLE bank_cards ADD COLUMN card_image_url VARCHAR",
            "badge_id": "ALTER TABLE bank_cards ADD COLUMN badge_id INTEGER REFERENCES card_badges(id) ON DELETE SET NULL",
            "interest_rate": "ALTER TABLE bank_cards ADD COLUMN interest_rate FLOAT DEFAULT 0.0",
            "grace_period": "ALTER TABLE bank_cards ADD COLUMN grace_period INTEGER DEFAULT 0",
            "cashback_categories": "ALTER TABLE bank_cards ADD COLUMN cashback_categories VARCHAR",
            "description": "ALTER TABLE bank_cards ADD COLUMN description TEXT",
            "promo_text": "ALTER TABLE bank_cards ADD COLUMN promo_text VARCHAR",
            "promo_until": "ALTER TABLE bank_cards ADD COLUMN promo_until DATE",
            "extra_conditions": "ALTER TABLE bank_cards ADD COLUMN extra_conditions JSON",
            "is_featured": "ALTER TABLE bank_cards ADD COLUMN is_featured BOOLEAN DEFAULT TRUE NOT NULL",
            "sort_order": "ALTER TABLE bank_cards ADD COLUMN sort_order INTEGER DEFAULT 100 NOT NULL",
        }
        with engine.begin() as conn:
            for col_name, ddl in alter_statements.items():
                if col_name not in bc_cols:
                    conn.execute(text(ddl))


ensure_schema_columns()


def seed_defaults() -> None:
    default_types = [
        ("debit", "Дебетовая", "💳"),
        ("credit", "Кредитная", "💰"),
    ]
    default_badges = [
        ("TOP", "#8A2BE2", "#FFFFFF"),
        ("NEW", "#10B981", "#FFFFFF"),
        ("ХИТ", "#F59E0B", "#FFFFFF"),
    ]
    with SessionLocal() as db:
        for slug, name, icon in default_types:
            if not db.query(models.CardType).filter(models.CardType.slug == slug).first():
                db.add(models.CardType(slug=slug, name=name, icon=icon))
        for b_name, bg, fg in default_badges:
            if not db.query(models.CardBadge).filter(models.CardBadge.name == b_name).first():
                db.add(models.CardBadge(name=b_name, bg_color=bg, text_color=fg))
        db.commit()


seed_defaults()

app = FastAPI(title="Bank Cards Aggregator API", version="1.1.0")

MEDIA_ROOT = Path(__file__).resolve().parent.parent / "media"
MEDIA_ROOT.mkdir(parents=True, exist_ok=True)
app.mount("/media", StaticFiles(directory=str(MEDIA_ROOT)), name="media")

admin = Admin(app, engine, title="НАЙДУ.ONLINE — Админка")
admin.add_view(BankCardAdmin)
admin.add_view(CardTypeAdmin)
admin.add_view(CardBadgeAdmin)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health", tags=["System"])
def health_check():
    return {"status": "ok"}


@app.get("/api/card-types", response_model=list[schemas.CardTypeResponse], tags=["Cards"])
def get_card_types(db: Session = Depends(get_db)):
    db_types = db.query(models.CardType).all()
    result = {
        t.slug: schemas.CardTypeResponse(slug=t.slug, name=t.name, icon=t.icon) for t in db_types
    }
    used_slugs = [row[0] for row in db.query(models.BankCard.card_type).distinct().all()]
    for slug in used_slugs:
        if slug and slug not in result:
            result[slug] = schemas.CardTypeResponse(slug=slug, name=slug, icon=None)
    return list(result.values())


@app.get("/api/categories", response_model=list[str], tags=["Cards"])
def get_cashback_categories(db: Session = Depends(get_db)):
    rows = (
        db.query(models.BankCard.cashback_categories)
        .filter(models.BankCard.cashback_categories.isnot(None))
        .all()
    )
    unique_cats: set[str] = set()
    for (raw,) in rows:
        for part in raw.split(","):
            cleaned = part.strip()
            if cleaned:
                unique_cats.add(cleaned)
    return sorted(unique_cats)


@app.get("/api/cards", response_model=list[schemas.CardResponse], tags=["Cards"])
def get_cards(
    card_type: str | None = Query(None, description="Фильтр по типу карты"),
    free_only: bool = Query(False, description="Только с бесплатным обслуживанием"),
    min_cashback: float | None = Query(None, ge=0, description="Минимальный процент кэшбэка"),
    category: str | None = Query(None, description="Фильтр по категории кэшбэка"),
    search: str | None = Query(None, description="Поиск по банку, названию или категории"),
    featured_only: bool = Query(False, description="Только избранные для главной страницы"),
    db: Session = Depends(get_db),
):
    query = db.query(models.BankCard).options(joinedload(models.BankCard.badge))

    if card_type:
        query = query.filter(models.BankCard.card_type == card_type)
    if free_only:
        query = query.filter(models.BankCard.annual_fee == 0)
    if min_cashback is not None:
        query = query.filter(models.BankCard.cashback_percent >= min_cashback)
    if category:
        query = query.filter(models.BankCard.cashback_categories.ilike(f"%{category.strip()}%"))
    if search:
        term = f"%{search.strip()}%"
        query = query.filter(
            or_(
                models.BankCard.name.ilike(term),
                models.BankCard.bank_name.ilike(term),
                models.BankCard.cashback_categories.ilike(term),
            )
        )
    if featured_only:
        query = query.filter(models.BankCard.is_featured.is_(True))

    cards = query.order_by(models.BankCard.sort_order.asc(), models.BankCard.id.desc()).all()

    today = date.today()
    for card in cards:
        if card.promo_until and card.promo_until < today:
            card.promo_text = None
            card.promo_until = None
        if card.extra_conditions is None:
            card.extra_conditions = []

    return cards


@app.post("/api/cards", response_model=schemas.CardResponse, status_code=201, tags=["Cards"])
def create_card(card: schemas.CardCreate, db: Session = Depends(get_db)):
    data = card.model_dump()
    db_card = models.BankCard(**data)
    db.add(db_card)
    db.commit()
    db.refresh(db_card)
    return db_card
