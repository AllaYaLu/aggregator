import json
import shutil
import uuid
from pathlib import Path

from markupsafe import Markup
from sqladmin import ModelView
from starlette.datastructures import UploadFile
from wtforms import Field, FileField, FloatField, SelectField, StringField

from .database import SessionLocal
from .models import Article, BankCard, CardBadge, CardType, Comment, Region, User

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


class RegionsModalWidget:
    """Удобное модальное окно с поиском и чекбоксами для выбора регионов РФ."""

    def __call__(self, field, **kwargs):
        options = []
        selected_ids = []
        for val, label, selected, *_ in field.iter_choices():
            options.append({"id": str(val), "label": str(label)})
            if selected:
                selected_ids.append(str(val))

        options_json = json.dumps(options, ensure_ascii=False).replace("'", "&#39;")
        selected_json = json.dumps(selected_ids, ensure_ascii=False).replace("'", "&#39;")

        html = f"""
        <div id="regions-picker-root">
            <select id="{field.id}" name="{field.name}" multiple style="display: none;"></select>
            <div style="display: flex; align-items: center; gap: 10px; flex-wrap: wrap;">
                <button type="button" id="rp-open-btn" class="btn btn-outline-primary btn-sm">
                    🗺️ Выбрать регионы (<span id="rp-count">{len(selected_ids)}</span>)
                </button>
                <button type="button" id="rp-clear-btn" class="btn btn-outline-secondary btn-sm">
                    Очистить
                </button>
            </div>
            <div id="rp-tags" style="display: flex; flex-wrap: wrap; gap: 6px; margin-top: 8px;"></div>

            <!-- Модальное окно -->
            <div id="rp-modal" style="display: none; position: fixed; inset: 0; background: rgba(0,0,0,0.55); z-index: 9999; align-items: center; justify-content: center; padding: 20px;">
                <div style="background: #fff; border-radius: 12px; width: 100%; max-width: 820px; max-height: 85vh; display: flex; flex-direction: column; box-shadow: 0 20px 50px rgba(0,0,0,0.3);">
                    <div style="padding: 16px 20px; border-bottom: 1px solid #dee2e6; display: flex; justify-content: space-between; align-items: center;">
                        <h5 style="margin: 0; font-weight: 700;">Выбор регионов РФ</h5>
                        <button type="button" id="rp-close-x" class="btn-close" aria-label="Close"></button>
                    </div>
                    <div style="padding: 12px 20px; border-bottom: 1px solid #e9ecef; display: flex; gap: 10px; flex-wrap: wrap; align-items: center; background: #f8f9fa;">
                        <input type="text" id="rp-search" class="form-control form-control-sm" placeholder="Поиск по названию или коду региона..." style="flex: 1; min-width: 220px;" />
                        <button type="button" id="rp-select-all" class="btn btn-sm btn-outline-primary">Выбрать все</button>
                        <button type="button" id="rp-deselect-all" class="btn btn-sm btn-outline-secondary">Снять все</button>
                    </div>
                    <div id="rp-list" style="padding: 16px 20px; overflow-y: auto; display: grid; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); gap: 8px;"></div>
                    <div style="padding: 12px 20px; border-top: 1px solid #dee2e6; display: flex; justify-content: space-between; align-items: center;">
                        <span class="text-muted small">Выбрано регионов: <strong id="rp-modal-count">{len(selected_ids)}</strong></span>
                        <button type="button" id="rp-done-btn" class="btn btn-primary btn-sm">Готово</button>
                    </div>
                </div>
            </div>
        </div>
        <script>
        (function() {{
            const allOptions = JSON.parse('{options_json}');
            const selectedSet = new Set(JSON.parse('{selected_json}'));
            const hiddenSelect = document.getElementById("{field.id}");
            const modal = document.getElementById("rp-modal");
            const listEl = document.getElementById("rp-list");
            const searchEl = document.getElementById("rp-search");
            const countEl = document.getElementById("rp-count");
            const modalCountEl = document.getElementById("rp-modal-count");
            const tagsEl = document.getElementById("rp-tags");

            function syncSelectAndTags() {{
                hiddenSelect.innerHTML = "";
                tagsEl.innerHTML = "";
                let count = 0;
                allOptions.forEach(opt => {{
                    const isSel = selectedSet.has(opt.id);
                    const optionEl = document.createElement("option");
                    optionEl.value = opt.id;
                    optionEl.textContent = opt.label;
                    optionEl.selected = isSel;
                    hiddenSelect.appendChild(optionEl);

                    if (isSel) {{
                        count++;
                        const badge = document.createElement("span");
                        badge.style.cssText = "background: #f1e6ff; color: #4a0e80; border: 1px solid #d5b8ff; border-radius: 16px; padding: 2px 10px; font-size: 12px; font-weight: 600;";
                        badge.textContent = opt.label;
                        tagsEl.appendChild(badge);
                    }}
                }});
                countEl.textContent = count;
                modalCountEl.textContent = count;
            }}

            function renderCheckboxes() {{
                const q = searchEl.value.trim().toLowerCase();
                listEl.innerHTML = "";
                allOptions.forEach(opt => {{
                    if (q && !opt.label.toLowerCase().includes(q)) return;
                    const label = document.createElement("label");
                    label.style.cssText = "display: flex; align-items: center; gap: 8px; padding: 6px 8px; border-radius: 6px; border: 1px solid #e9ecef; cursor: pointer; font-size: 13px; margin: 0; background: " + (selectedSet.has(opt.id) ? "#f8f2ff" : "#fff") + ";";
                    const cb = document.createElement("input");
                    cb.type = "checkbox";
                    cb.checked = selectedSet.has(opt.id);
                    cb.addEventListener("change", () => {{
                        if (cb.checked) selectedSet.add(opt.id);
                        else selectedSet.delete(opt.id);
                        label.style.background = cb.checked ? "#f8f2ff" : "#fff";
                        syncSelectAndTags();
                    }});
                    const span = document.createElement("span");
                    span.textContent = opt.label;
                    label.appendChild(cb);
                    label.appendChild(span);
                    listEl.appendChild(label);
                }});
            }}

            document.getElementById("rp-open-btn").addEventListener("click", () => {{
                modal.style.display = "flex";
                renderCheckboxes();
                searchEl.focus();
            }});
            document.getElementById("rp-close-x").addEventListener("click", () => modal.style.display = "none");
            document.getElementById("rp-done-btn").addEventListener("click", () => modal.style.display = "none");
            modal.addEventListener("click", (e) => {{ if (e.target === modal) modal.style.display = "none"; }});
            document.getElementById("rp-clear-btn").addEventListener("click", () => {{
                selectedSet.clear();
                syncSelectAndTags();
            }});
            document.getElementById("rp-select-all").addEventListener("click", () => {{
                allOptions.forEach(opt => selectedSet.add(opt.id));
                syncSelectAndTags();
                renderCheckboxes();
            }});
            document.getElementById("rp-deselect-all").addEventListener("click", () => {{
                selectedSet.clear();
                syncSelectAndTags();
                renderCheckboxes();
            }});
            searchEl.addEventListener("input", renderCheckboxes);

            syncSelectAndTags();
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
        "apply_url": "Партнёрская ссылка",
        "image_url": "Ссылка на логотип банка",
        "card_image_url": "Ссылка на обложку карты",
        "availability_mode": "География действия карты",
        "regions": "Выбранные регионы РФ",
    }

    form_overrides = {
        "cashback_percent": FloatField,
        "interest_rate": FloatField,
        "card_type": SelectField,
        "availability_mode": SelectField,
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
        "availability_mode": {
            "choices": [
                ("all", "Вся Россия (без ограничений)"),
                ("include", "Только выбранные регионы"),
                ("exclude", "Вся Россия, кроме выбранных регионов"),
            ],
            "description": "Определяет, как применяется список регионов ниже.",
        },
        "regions": {
            "description": "Выберите один или несколько регионов (не требуется, если выбрано «Вся Россия»)."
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

        form_class.regions.kwargs["widget"] = RegionsModalWidget()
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


class RegionAdmin(ModelView, model=Region):
    name = "Регион РФ"
    name_plural = "Регионы РФ"
    icon = "fa-solid fa-map-location-dot"
    column_list = [Region.id, Region.code, Region.name]
    column_searchable_list = [Region.name, Region.code]


class UserAdmin(ModelView, model=User):
    name = "Пользователь"
    name_plural = "Пользователи"
    icon = "fa-solid fa-users"
    column_list = [
        User.id,
        User.full_name,
        User.email,
        User.role,
        User.is_active,
        User.created_at,
    ]
    column_searchable_list = [User.email, User.full_name]
    form_excluded_columns = [User.hashed_password, User.created_at, User.favorite_cards]

    column_labels = {
        "id": "ID",
        "email": "Email",
        "full_name": "Имя / Псевдоним",
        "bio": "Подпись автора",
        "avatar_url": "Ссылка на аватар",
        "role": "Роль",
        "is_active": "Активен",
        "created_at": "Дата регистрации",
    }

    form_overrides = {
        "role": SelectField,
    }

    form_args = {
        "role": {
            "choices": [
                ("user", "Пользователь (читатель)"),
                ("author", "Автор блога (редакторский кабинет)"),
                ("admin", "Администратор (полный доступ)"),
            ],
            "description": "Выберите «Автор блога», чтобы открыть пользователю доступ к созданию статей.",
        },
        "bio": {
            "description": "Отображается под статьями автора (например: «Финансовый обозреватель»).",
        },
    }


class ArticleAdmin(ModelView, model=Article):
    name = "Статья"
    name_plural = "Статьи блога"
    icon = "fa-solid fa-newspaper"
    column_list = [
        Article.id,
        Article.title,
        Article.category,
        Article.author,
        Article.is_published,
        Article.views_count,
        Article.created_at,
    ]
    column_searchable_list = [Article.title, Article.slug]
    form_excluded_columns = [Article.comments, Article.created_at, Article.updated_at]


class CommentAdmin(ModelView, model=Comment):
    name = "Комментарий"
    name_plural = "Комментарии"
    icon = "fa-solid fa-comments"
    column_list = [
        Comment.id,
        Comment.author,
        Comment.article,
        Comment.content,
        Comment.created_at,
    ]
    column_searchable_list = [Comment.content]
    form_excluded_columns = [Comment.created_at]
