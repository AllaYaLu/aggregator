import shutil
import uuid
from pathlib import Path

from sqladmin import ModelView
from starlette.datastructures import UploadFile
from wtforms import FileField, FloatField, SelectField

from .database import SessionLocal
from .models import BankCard, CardType

MEDIA_ROOT = Path(__file__).resolve().parent.parent / "media"


def save_uploaded_file(upload: UploadFile | None, subfolder: str) -> str | None:
    if not upload or not getattr(upload, "filename", ""):
        return None
    target_dir = MEDIA_ROOT / subfolder
    target_dir.mkdir(parents=True, exist_ok=True)
    ext = Path(upload.filename).suffix.lower() or ".png"
    filename = f"{uuid.uuid4().hex}{ext}"
    file_path = target_dir / filename
    with file_path.open("wb") as buffer:
        shutil.copyfileobj(upload.file, buffer)
    return f"/media/{subfolder}/{filename}"


class CardTypeAdmin(ModelView, model=CardType):
    name = "Тип карты"
    name_plural = "Типы карт"
    icon = "fa-solid fa-tags"
    column_list = [CardType.id, CardType.slug, CardType.name]


class BankCardAdmin(ModelView, model=BankCard):
    name = "Банковская карта"
    name_plural = "Банковские карты"
    icon = "fa-solid fa-credit-card"
    column_list = [
        BankCard.id,
        BankCard.bank_name,
        BankCard.name,
        BankCard.card_type,
        BankCard.cashback_percent,
        BankCard.annual_fee,
    ]

    form_overrides = {
        "cashback_percent": FloatField,
        "card_type": SelectField,
    }
    
    form_args = {
        "card_type": {
            "coerce": str,
            "validate_choice": False,
        }
    }
    

    async def scaffold_form(self, rules=None):
        form_class = await super().scaffold_form(rules)
        with SessionLocal() as db:
            types = db.query(CardType).all()
            choices = [(t.slug, f"{t.name} ({t.slug})") for t in types]
        if not choices:
            choices = [("debit", "Дебетовая (debit)"), ("credit", "Кредитная (credit)")]
        form_class.card_type.kwargs["choices"] = choices

        form_class.image_file = FileField("Загрузить логотип банка с компьютера")
        form_class.card_image_file = FileField("Загрузить обложку карты с компьютера")
        
        return form_class

    async def on_model_change(self, data: dict, model: BankCard, is_created: bool, request) -> None:
        logo_upload = data.pop("image_file", None)
        card_upload = data.pop("card_image_file", None)

        logo_path = save_uploaded_file(logo_upload, "logos")
        if logo_path:
            data["image_url"] = logo_path
            model.image_url = logo_path

        card_path = save_uploaded_file(card_upload, "cards")
        if card_path:
            data["card_image_url"] = card_path
            model.card_image_url = card_path
