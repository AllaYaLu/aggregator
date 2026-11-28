from pathlib import Path

from fastapi import Depends, FastAPI, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from sqladmin import Admin
from sqlalchemy import inspect, text
from sqlalchemy.orm import Session

from . import models, schemas
from .admin import BankCardAdmin, CardTypeAdmin
from .database import SessionLocal, engine, get_db

models.Base.metadata.create_all(bind=engine)


def ensure_schema_columns() -> None:
    inspector = inspect(engine)
    if "bank_cards" in inspector.get_table_names():
        columns = {col["name"] for col in inspector.get_columns("bank_cards")}
        if "card_image_url" not in columns:
            with engine.begin() as conn:
                conn.execute(text("ALTER TABLE bank_cards ADD COLUMN card_image_url VARCHAR"))


ensure_schema_columns()


def seed_default_card_types() -> None:
    defaults = [
        ("debit", "Дебетовая"),
        ("credit", "Кредитная"),
    ]
    with SessionLocal() as db:
        for slug, name in defaults:
            exists = db.query(models.CardType).filter(models.CardType.slug == slug).first()
            if not exists:
                db.add(models.CardType(slug=slug, name=name))
        db.commit()


seed_default_card_types()

app = FastAPI(title="Bank Cards Aggregator API", version="1.0.0")

MEDIA_ROOT = Path(__file__).resolve().parent.parent / "media"
MEDIA_ROOT.mkdir(parents=True, exist_ok=True)
app.mount("/media", StaticFiles(directory=str(MEDIA_ROOT)), name="media")

admin = Admin(app, engine)
admin.add_view(BankCardAdmin)
admin.add_view(CardTypeAdmin)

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
    result = {t.slug: t.name for t in db_types}
    # Подстраховка: если в картах есть тип, которого нет в справочнике, тоже отдаём его
    used_slugs = [row[0] for row in db.query(models.BankCard.card_type).distinct().all()]
    for slug in used_slugs:
        if slug and slug not in result:
            result[slug] = slug
    return [schemas.CardTypeResponse(slug=k, name=v) for k, v in result.items()]


@app.get("/api/cards", response_model=list[schemas.CardResponse], tags=["Cards"])
def get_cards(
    card_type: str | None = Query(None, description="Фильтр по типу карты"),
    free_only: bool = Query(False, description="Только с бесплатным обслуживанием"),
    min_cashback: float | None = Query(None, ge=0, description="Минимальный процент кэшбэка"),
    db: Session = Depends(get_db),
):
    query = db.query(models.BankCard)

    if card_type:
        query = query.filter(models.BankCard.card_type == card_type)
    if free_only:
        query = query.filter(models.BankCard.annual_fee == 0)
    if min_cashback is not None:
        query = query.filter(models.BankCard.cashback_percent >= min_cashback)

    return query.all()


@app.post("/api/cards", response_model=schemas.CardResponse, status_code=201, tags=["Cards"])
def create_card(card: schemas.CardCreate, db: Session = Depends(get_db)):
    db_card = models.BankCard(**card.model_dump())
    db.add(db_card)
    db.commit()
    db.refresh(db_card)
    return db_card
