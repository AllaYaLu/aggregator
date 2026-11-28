import json
import shutil
import uuid
from pathlib import Path

from markupsafe import Markup
from sqladmin import ModelView
from starlette.datastructures import UploadFile
from wtforms import Field, FileField, FloatField, SelectField, StringField

from .database import SessionLocal
from .models import BankCard, CardBadge, CardType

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


class ExtraConditionsWidget:
    """Визуальный конструктор списка дополнительных условий в админке."""

    def __call__(self, field, **kwargs):
        items = field.data if isinstance(field.data, list) else []
        initial_json = json.dumps(items, ensure_ascii=False).replace("'", "&#39;")
        html = f"""
        <div id="extra-conditions-builder" style="border: 1px solid #dee2e6; border-radius: 8px; padding: 12px; background: #f8f9fa;">
            <input type="hidden" id="{field.id}" name="{field.name}" value='{initial_json}' />
            <div id="ec-rows" style="display: flex; flex-direction: column; gap: 8px; margin-bottom: 10px;"></div>
            <button type="button" id="ec-add-btn" class="btn btn-sm btn-outline-primary">
                + Добавить условие
            </button>
            <small class="form-text text-muted d-block mt-1">
                Отметьте галочкой одно условие, которое выведется 3-м пунктом в миниатюре карточки (рядом с кэшбэком и обслуживанием).
            </small>
        </div>
        <script>
        (function() {{
            const hiddenInput = document.getElementById("{field.id}");
            const rowsContainer = document.getElementById("ec-rows");
            const addBtn = document.getElementById("ec-add-btn");
            let data = [];
            try {{ data = JSON.parse(hiddenInput.value || "[]"); }} catch (e) {{ data = []; }}

            function sync() {{
                hiddenInput.value = JSON.stringify(data);
            }}

            function render() {{
                rowsContainer.innerHTML = "";
                data.forEach((item, idx) => {{
                    const row = document.createElement("div");
                    row.style.cssText = "display: flex; gap: 8px; align-items: center; flex-wrap: wrap; background: #fff; padding: 8px; border-radius: 6px; border: 1px solid #e9ecef;";
                    row.innerHTML = `
                        <input type="text" placeholder="Название (напр. Снятие наличных)" value="${{(item.label || "").replace(/"/g, '&quot;')}}" class="form-control form-control-sm" style="flex: 1; min-width: 180px;" data-field="label" />
                        <input type="text" placeholder="Значение (напр. Без комиссии)" value="${{(item.value || "").replace(/"/g, '&quot;')}}" class="form-control form-control-sm" style="flex: 1; min-width: 180px;" data-field="value" />
                        <label style="display: flex; align-items: center; gap: 4px; font-size: 12px; margin: 0; cursor: pointer; white-space: nowrap;">
                            <input type="checkbox" ${{item.is_highlighted ? "checked" : ""}} data-field="is_highlighted" />
                            3-м пунктом в карточке
                        </label>
                        <button type="button" class="btn btn-sm btn-outline-danger" data-action="remove">✕</button>
                    `;
                    row.querySelector('[data-field="label"]').addEventListener("input", (e) => {{
                        data[idx].label = e.target.value;
                        sync();
                    }});
                    row.querySelector('[data-field="value"]').addEventListener("input", (e) => {{
                        data[idx].value = e.target.value;
                        sync();
                    }});
                    row.querySelector('[data-field="is_highlighted"]').addEventListener("change", (e) => {{
                        if (e.target.checked) {{
                            data.forEach((el, i) => el.is_highlighted = (i === idx));
                            render();
                        }} else {{
                            data[idx].is_highlighted = false;
                        }}
                        sync();
                    }});
                    row.querySelector('[data-action="remove"]').addEventListener("click", () => {{
                        data.splice(idx, 1);
                        sync();
                        render();
                    }});
                    rowsContainer.appendChild(row);
                }});
            }}

            addBtn.addEventListener("click", () => {{
                data.push({{ label: "", value: "", is_highlighted: false }});
                sync();
                render();
            }});

            render();
        }})();
        </script>
        """
        return Markup(html)


class ExtraConditionsField(Field):
    widget = ExtraConditionsWidget()

    def process_formdata(self, valuelist):
        if valuelist and valuelist[0]:
            try:
                parsed = json.loads(valuelist[0])
                self.data = [
                    item
                    for item in parsed
                    if item.get("label", "").strip() and item.get("value", "").strip()
                ]
            except (ValueError, TypeError):
                self.data = []
        else:
            self.data = []


class CardTypeAdmin(ModelView, model=CardType):
    name = "Тип карты"
    name_plural = "Типы карт"
    icon = "fa-solid fa-tags"
    column_list = [CardType.id, CardType.icon, CardType.slug, CardType.name]

    column_labels = {
        "id": "ID",
        "icon": "Иконка (эмодзи)",
        "slug": "Системный код (латиницей)",
        "name": "Название типа карты",
    }

    form_widget_args = {
        "icon": {"placeholder": "Например: 🚗 или ✈️"},
        "slug": {"placeholder": "Например: auto или travel"},
        "name": {"placeholder": "Например: Автокарта или Мильная"},
    }

    form_args = {
        "slug": {
            "description": "Используется в адресе и фильтрах (только латинские буквы, например: debit, credit, kids)."
        },
        "icon": {
            "description": "Необязательно. Будет отображаться рядом с названием типа на карточке."
        },
    }


class CardBadgeAdmin(ModelView, model=CardBadge):
    name = "Бэйдж карты"
    name_plural = "Бэйджи карт"
    icon = "fa-solid fa-certificate"
    column_list = [CardBadge.id, CardBadge.name, CardBadge.bg_color, CardBadge.text_color]
    form_excluded_columns = [CardBadge.cards]

    column_labels = {
        "id": "ID",
        "name": "Текст на бэйдже",
        "bg_color": "Цвет фона",
        "text_color": "Цвет текста",
    }

    form_widget_args = {
        "name": {"placeholder": "Например: TOP, NEW, ХИТ или АКЦИЯ"},
        "bg_color": {"type": "color", "style": "width: 80px; height: 38px; padding: 2px;"},
        "text_color": {"type": "color", "style": "width: 80px; height: 38px; padding: 2px;"},
    }

    form_overrides = {
        "bg_color": StringField,
        "text_color": StringField,
    }


class BankCardAdmin(ModelView, model=BankCard):
    name = "Банковская карта"
    name_plural = "Банковские карты"
    icon = "fa-solid fa-credit-card"
    column_list = [
        BankCard.id,
        BankCard.bank_name,
        BankCard.name,
        BankCard.card_type,
        BankCard.badge,
        BankCard.cashback_percent,
        BankCard.annual_fee,
        BankCard.is_featured,
    ]

    column_labels = {
        "id": "ID",
        "badge": "Маркетинговый бэйдж",
        "name": "Название карты",
        "bank_name": "Название банка",
        "card_type": "Тип карты",
        "annual_fee": "Обслуживание (₽/год)",
        "cashback_percent": "Максимальный кэшбэк (%)",
        "interest_rate": "Процент на остаток (%)",
        "grace_period": "Льготный период (дней)",
        "cashback_categories": "Категории кэшбэка",
        "description": "Подробное описание и условия",
        "promo_text": "Текст временной акции",
        "promo_until": "Акция действует до",
        "extra_conditions": "Дополнительные условия карты",
        "is_featured": "Показывать на главной странице",
        "sort_order": "Порядок сортировки",
        "apply_url": "Партнёрская ссылка (Пампаду)",
        "image_url": "Ссылка на логотип банка",
        "card_image_url": "Ссылка на обложку карты",
    }

    form_overrides = {
        "cashback_percent": FloatField,
        "interest_rate": FloatField,
        "card_type": SelectField,
        "extra_conditions": ExtraConditionsField,
    }

    form_widget_args = {
        "name": {"placeholder": "Например: Black, Платинум или Альфа-Карта"},
        "bank_name": {"placeholder": "Например: Т-Банк, Альфа-Банк или ВТБ"},
        "annual_fee": {"placeholder": "0 — если карта полностью бесплатная"},
        "cashback_percent": {"placeholder": "Например: 15.0"},
        "interest_rate": {"placeholder": "0 — если нет процента на остаток"},
        "grace_period": {"placeholder": "0 — для дебетовых карт; например, 120 — для кредитных"},
        "cashback_categories": {"placeholder": "Супермаркеты, АЗС, Кафе и рестораны, Такси"},
        "description": {
            "rows": 4,
            "placeholder": "Подробно опишите лимиты кэшбэка, требования к заёмщику, стоимость СМС и особенности...",
        },
        "promo_text": {"placeholder": "Например: Кэшбэк 100% на супермаркеты в первый месяц!"},
        "sort_order": {"placeholder": "100 (чем меньше число, тем выше карта в списке)"},
        "apply_url": {"placeholder": "https://pampadu.ru..."},
        "image_url": {
            "placeholder": "Заполнится само при загрузке файла ниже, либо вставьте прямую ссылку"
        },
        "card_image_url": {
            "placeholder": "Заполнится само при загрузке файла ниже, либо вставьте прямую ссылку"
        },
    }

    form_args = {
        "card_type": {
            "coerce": str,
            "validate_choice": False,
        },
        "badge": {
            "description": "Необязательно. Выберите ярлык (TOP, NEW и т.д.), который отобразится на обложке карты."
        },
        "cashback_categories": {
            "description": "Указывайте через запятую — по ним автоматически сформируется фильтр и теги с иконками."
        },
        "promo_until": {"description": "После этой даты акция автоматически скроется с сайта."},
        "is_featured": {
            "description": "Если включено — карта попадёт в подборку на главной странице."
        },
        "sort_order": {
            "description": "Чем меньше число (например, 1, 10, 50), тем левее и выше карта будет в выдаче."
        },
    }

    async def scaffold_form(self, rules=None):
        form_class = await super().scaffold_form(rules)
        with SessionLocal() as db:
            types = db.query(CardType).all()
            choices = [(t.slug, f"{t.icon or ''} {t.name} ({t.slug})".strip()) for t in types]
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
