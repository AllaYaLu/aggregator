from datetime import date
from pathlib import Path

from fastapi import Depends, FastAPI, HTTPException, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from sqladmin import Admin
from sqlalchemy import inspect, text
from sqlalchemy.orm import Session, joinedload

from app.geoip import detect_region_code_by_ip

from . import auth_routes, blog_routes, models, schemas
from .admin import (
    ArticleAdmin,
    BankCardAdmin,
    CardBadgeAdmin,
    CardTypeAdmin,
    CommentAdmin,
    RegionAdmin,
    UserAdmin,
)
from .database import SessionLocal, engine, get_db
from .regions_data import RUSSIAN_REGIONS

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
            "availability_mode": "ALTER TABLE bank_cards ADD COLUMN availability_mode VARCHAR(20) DEFAULT 'all' NOT NULL",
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
        existing_codes = {code for (code,) in db.query(models.Region.code).all()}
        for code, r_name in RUSSIAN_REGIONS:
            if code not in existing_codes:
                db.add(models.Region(code=code, name=r_name))
        db.commit()


seed_defaults()

app = FastAPI(title="Bank Cards Aggregator API", version="1.2.0")

MEDIA_ROOT = Path(__file__).resolve().parent.parent / "media"
MEDIA_ROOT.mkdir(parents=True, exist_ok=True)
app.mount("/media", StaticFiles(directory=str(MEDIA_ROOT)), name="media")

admin = Admin(app, engine, title="НАЙДУ.ONLINE — Админка")
admin.add_view(BankCardAdmin)
admin.add_view(CardTypeAdmin)
admin.add_view(CardBadgeAdmin)
admin.add_view(RegionAdmin)
admin.add_view(UserAdmin)
admin.add_view(ArticleAdmin)
admin.add_view(CommentAdmin)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_routes.router)
app.include_router(blog_routes.router)


def _normalize_card(card: models.BankCard) -> models.BankCard:
    today = date.today()
    if card.promo_until and card.promo_until < today:
        card.promo_text = None
        card.promo_until = None
    if card.extra_conditions is None:
        card.extra_conditions = []
    return card


def _is_available_in_region(card: models.BankCard, region_id: int | None) -> bool:
    if region_id is None or card.availability_mode == "all":
        return True
    region_ids = {r.id for r in card.regions}
    if card.availability_mode == "include":
        return region_id in region_ids
    if card.availability_mode == "exclude":
        return region_id not in region_ids
    return True


@app.get("/health", tags=["System"])
def health_check():
    return {"status": "ok"}


@app.get("/api/regions", response_model=list[schemas.RegionResponse], tags=["Cards"])
def get_regions(db: Session = Depends(get_db)):
    return db.query(models.Region).order_by(models.Region.id.asc()).all()


@app.get("/api/banks", response_model=list[str], tags=["Cards"])
def get_banks(db: Session = Depends(get_db)):
    rows = db.query(models.BankCard.bank_name).distinct().all()
    return sorted({name.strip() for (name,) in rows if name and name.strip()})


@app.get("/api/card-types", response_model=list[schemas.CardTypeResponse], tags=["Cards"])
def get_card_types(db: Session = Depends(get_db)):
    db_types = db.query(models.CardType).all()
    result = {
        t.slug: schemas.CardTypeResponse(slug=t.slug, name=t.name, icon=t.icon) for t in db_types
    }
    used_rows = db.query(models.BankCard.card_type).distinct().all()
    for (slug,) in used_rows:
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
    bank_name: str | None = Query(None, description="Фильтр по банку"),
    free_only: bool = Query(False, description="Только с бесплатным обслуживанием"),
    min_cashback: float | None = Query(None, ge=0, description="Минимальный процент кэшбэка"),
    min_grace: int | None = Query(None, ge=0, description="Минимальный льготный период (дней)"),
    min_interest: float | None = Query(None, ge=0, description="Минимальный процент на остаток"),
    category: str | None = Query(None, description="Фильтр по категории кэшбэка"),
    search: str | None = Query(None, description="Поиск по банку, названию или категории"),
    region_id: int | None = Query(None, description="ID региона пользователя"),
    featured_only: bool = Query(False, description="Только избранные для главной страницы"),
    db: Session = Depends(get_db),
):
    query = db.query(models.BankCard).options(
        joinedload(models.BankCard.badge),
        joinedload(models.BankCard.regions),
    )

    if card_type:
        query = query.filter(models.BankCard.card_type == card_type)
    if bank_name:
        query = query.filter(models.BankCard.bank_name == bank_name)
    if free_only:
        query = query.filter(models.BankCard.annual_fee == 0)
    if min_cashback is not None:
        query = query.filter(models.BankCard.cashback_percent >= min_cashback)
    if min_grace is not None:
        query = query.filter(models.BankCard.grace_period >= min_grace)
    if min_interest is not None:
        query = query.filter(models.BankCard.interest_rate >= min_interest)
    if featured_only:
        query = query.filter(models.BankCard.is_featured.is_(True))

    cards = query.order_by(models.BankCard.sort_order.asc(), models.BankCard.id.desc()).all()

    search_lower = search.strip().lower() if search and search.strip() else None
    category_lower = category.strip().lower() if category and category.strip() else None

    result = []
    for card in cards:
        if not _is_available_in_region(card, region_id):
            continue
        if category_lower:
            cats = (card.cashback_categories or "").lower()
            if category_lower not in cats:
                continue
        if search_lower:
            haystack = f"{card.name} {card.bank_name} {card.cashback_categories or ''}".lower()
            if search_lower not in haystack:
                continue
        result.append(_normalize_card(card))

    return result


@app.get("/api/cards/{card_id}", response_model=schemas.CardResponse, tags=["Cards"])
def get_card_by_id(card_id: int, db: Session = Depends(get_db)):
    card = (
        db.query(models.BankCard)
        .options(joinedload(models.BankCard.badge), joinedload(models.BankCard.regions))
        .filter(models.BankCard.id == card_id)
        .first()
    )
    if not card:
        raise HTTPException(status_code=404, detail="Карта не найдена")
    return _normalize_card(card)


@app.post("/api/cards", response_model=schemas.CardResponse, status_code=201, tags=["Cards"])
def create_card(card: schemas.CardCreate, db: Session = Depends(get_db)):
    data = card.model_dump()
    db_card = models.BankCard(**data)
    db.add(db_card)
    db.commit()
    db.refresh(db_card)
    return db_card


@app.get("/api/detect-region")
def detect_region(request: Request, db: Session = Depends(get_db)):
    client_ip = request.headers.get("X-Real-IP") or (request.client.host if request.client else None)
    region_code = detect_region_code_by_ip(client_ip)
    
    region = db.query(models.Region).filter(models.Region.code == region_code).first()
    if not region:
        region = db.query(models.Region).filter(models.Region.code == "77").first()
        
    return {
        "id": region.id,
        "code": region.code,
        "name": region.name,
        "detected": client_ip not in (None, "127.0.0.1", "localhost", "::1", "testclient")
    }