import re
import shutil
import uuid
from pathlib import Path

from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile, status
from sqlalchemy.orm import Session, joinedload

from . import models, schemas
from .database import get_db
from .security import get_current_user, require_author_or_admin

router = APIRouter(prefix="/api/blog", tags=["Блог и Студия автора"])

MEDIA_ROOT = Path(__file__).resolve().parent.parent / "media"
ALLOWED_IMAGE_TYPES = {"image/jpeg", "image/png", "image/webp", "image/gif"}

CYRILLIC_MAP = {
    "а": "a", "б": "b", "в": "v", "г": "g", "д": "d", "е": "e", "ё": "yo",
    "ж": "zh", "з": "z", "и": "i", "й": "y", "к": "k", "л": "l", "м": "m",
    "н": "n", "о": "o", "п": "p", "р": "r", "с": "s", "т": "t", "у": "u",
    "ф": "f", "х": "kh", "ц": "ts", "ч": "ch", "ш": "sh", "щ": "shch",
    "ъ": "", "ы": "y", "ь": "", "э": "e", "ю": "yu", "я": "ya",
}


def _slugify(text: str) -> str:
    translit = "".join(CYRILLIC_MAP.get(ch, ch) for ch in text.lower())
    cleaned = re.sub(r"[^a-z0-9]+", "-", translit).strip("-")
    return cleaned[:200] or f"article-{uuid.uuid4().hex[:8]}"


def _generate_unique_slug(db: Session, title: str, exclude_id: int | None = None) -> str:
    base_slug = _slugify(title)
    candidate = base_slug
    counter = 2
    while True:
        query = db.query(models.Article.id).filter(
            models.Article.slug == candidate)
        if exclude_id is not None:
            query = query.filter(models.Article.id != exclude_id)
        if query.first() is None:
            return candidate
        candidate = f"{base_slug}-{counter}"
        counter += 1


def _to_list_item(article: models.Article) -> schemas.ArticleListItem:
    return schemas.ArticleListItem(
        id=article.id,
        title=article.title,
        slug=article.slug,
        excerpt=article.excerpt,
        cover_url=article.cover_url,
        category=article.category,
        is_published=article.is_published,
        views_count=article.views_count,
        comments_count=len(article.comments),
        author=schemas.AuthorShort.model_validate(article.author),
        created_at=article.created_at,
        updated_at=article.updated_at,
    )


def _to_detail(article: models.Article) -> schemas.ArticleDetail:
    return schemas.ArticleDetail(
        id=article.id,
        title=article.title,
        slug=article.slug,
        excerpt=article.excerpt,
        content=article.content,
        cover_url=article.cover_url,
        category=article.category,
        is_published=article.is_published,
        views_count=article.views_count,
        comments_count=len(article.comments),
        author=schemas.AuthorShort.model_validate(article.author),
        comments=[schemas.CommentResponse.model_validate(
            c) for c in article.comments],
        created_at=article.created_at,
        updated_at=article.updated_at,
    )


# --- ЗАГРУЗКА ОБЛОЖЕК И ИЛЛЮСТРАЦИЙ ---


@router.post("/upload-image")
def upload_blog_image(
    file: UploadFile = File(...),
    _: models.User = Depends(require_author_or_admin),
):
    if file.content_type not in ALLOWED_IMAGE_TYPES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Поддерживаются только изображения (JPG, PNG, WebP, GIF)",
        )

    blog_dir = MEDIA_ROOT / "blog"
    blog_dir.mkdir(parents=True, exist_ok=True)

    ext = Path(file.filename or "image.png").suffix.lower() or ".png"
    filename = f"{uuid.uuid4().hex}{ext}"
    file_path = blog_dir / filename

    with file_path.open("wb") as buffer:
        shutil.copyfileobj(file.file, buffer)

    return {"url": f"/media/blog/{filename}"}


# --- ПУБЛИЧНЫЙ БЛОГ ---


@router.get("/articles", response_model=list[schemas.ArticleListItem])
def list_public_articles(
    category: str | None = Query(default=None),
    search: str | None = Query(default=None),
    db: Session = Depends(get_db),
):
    query = (
        db.query(models.Article)
        .options(joinedload(models.Article.author), joinedload(models.Article.comments))
        .filter(models.Article.is_published.is_(True))
    )

    if category and category != "Все":
        query = query.filter(models.Article.category == category)

    if search and search.strip():
        pattern = f"%{search.strip()}%"
        query = query.filter(
            models.Article.title.ilike(
                pattern) | models.Article.excerpt.ilike(pattern)
        )

    articles = query.order_by(models.Article.created_at.desc()).all()
    return [_to_list_item(a) for a in articles]


@router.get("/articles/{slug}", response_model=schemas.ArticleDetail)
def get_article_by_slug(slug: str, db: Session = Depends(get_db)):
    article = (
        db.query(models.Article)
        .options(
            joinedload(models.Article.author),
            joinedload(models.Article.comments).joinedload(
                models.Comment.author),
        )
        .filter(models.Article.slug == slug, models.Article.is_published.is_(True))
        .first()
    )
    if not article:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Статья не найдена")

    article.views_count += 1
    db.commit()
    db.refresh(article)
    return _to_detail(article)


# --- СТУДИЯ АВТОРА / РЕДАКТОРА ---


@router.get("/studio/articles", response_model=list[schemas.ArticleListItem])
def list_studio_articles(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(require_author_or_admin),
):
    query = db.query(models.Article).options(
        joinedload(models.Article.author), joinedload(models.Article.comments)
    )
    if current_user.role != "admin":
        query = query.filter(models.Article.author_id == current_user.id)

    articles = query.order_by(models.Article.updated_at.desc()).all()
    return [_to_list_item(a) for a in articles]


@router.get("/studio/articles/{article_id}", response_model=schemas.ArticleDetail)
def get_studio_article(
    article_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(require_author_or_admin),
):
    article = (
        db.query(models.Article)
        .options(
            joinedload(models.Article.author),
            joinedload(models.Article.comments).joinedload(
                models.Comment.author),
        )
        .filter(models.Article.id == article_id)
        .first()
    )
    if not article:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Статья не найдена")

    if current_user.role != "admin" and article.author_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, detail="Нет доступа к статье")

    return _to_detail(article)


@router.post("/studio/articles", response_model=schemas.ArticleDetail, status_code=status.HTTP_201_CREATED)
def create_article(
    payload: schemas.ArticleCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(require_author_or_admin),
):
    slug = _generate_unique_slug(db, payload.title)
    article = models.Article(
        title=payload.title.strip(),
        slug=slug,
        excerpt=payload.excerpt.strip() if payload.excerpt else None,
        content=payload.content,
        cover_url=payload.cover_url,
        category=payload.category.strip() or "Обзоры карт",
        is_published=payload.is_published,
        author_id=current_user.id,
    )
    db.add(article)
    db.commit()
    db.refresh(article)
    return _to_detail(article)


@router.patch("/studio/articles/{article_id}", response_model=schemas.ArticleDetail)
def update_article(
    article_id: int,
    payload: schemas.ArticleUpdate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(require_author_or_admin),
):
    article = (
        db.query(models.Article)
        .options(
            joinedload(models.Article.author),
            joinedload(models.Article.comments).joinedload(
                models.Comment.author),
        )
        .filter(models.Article.id == article_id)
        .first()
    )
    if not article:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Статья не найдена")

    if current_user.role != "admin" and article.author_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN,
                            detail="Нет прав на редактирование")

    if payload.title is not None:
        new_title = payload.title.strip()
        if new_title != article.title:
            article.title = new_title
            article.slug = _generate_unique_slug(
                db, new_title, exclude_id=article.id)

    if "excerpt" in payload.model_fields_set:
        article.excerpt = payload.excerpt.strip() if payload.excerpt else None
    if payload.content is not None:
        article.content = payload.content
    if "cover_url" in payload.model_fields_set:
        article.cover_url = payload.cover_url
    if payload.category is not None:
        article.category = payload.category.strip() or "Обзоры карт"
    if payload.is_published is not None:
        article.is_published = payload.is_published

    db.commit()
    db.refresh(article)
    return _to_detail(article)


@router.delete("/studio/articles/{article_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_article(
    article_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(require_author_or_admin),
):
    article = db.query(models.Article).filter(
        models.Article.id == article_id).first()
    if not article:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Статья не найдена")

    if current_user.role != "admin" and article.author_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, detail="Нет прав на удаление")

    db.delete(article)
    db.commit()


# --- КОММЕНТАРИИ ---


@router.post(
    "/articles/{slug}/comments",
    response_model=schemas.CommentResponse,
    status_code=status.HTTP_201_CREATED,
)
def add_comment(
    slug: str,
    payload: schemas.CommentCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    article = (
        db.query(models.Article)
        .filter(models.Article.slug == slug, models.Article.is_published.is_(True))
        .first()
    )
    if not article:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Статья не найдена")

    comment = models.Comment(
        content=payload.content.strip(),
        article_id=article.id,
        author_id=current_user.id,
    )
    db.add(comment)
    db.commit()
    db.refresh(comment)
    return schemas.CommentResponse.model_validate(comment)


@router.delete("/comments/{comment_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_comment(
    comment_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    comment = db.query(models.Comment).filter(models.Comment.id == comment_id).first()
    if not comment:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Комментарий не найден")

    if current_user.role != "admin" and comment.author_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Нельзя удалить чужой комментарий",
        )

    db.delete(comment)
    db.commit()

