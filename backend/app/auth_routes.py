import shutil
import uuid
from pathlib import Path

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from sqlalchemy.orm import Session

from . import models, schemas
from .database import get_db
from .security import (
    create_access_token,
    get_current_user,
    hash_password,
    verify_password,
)

router = APIRouter(prefix="/api/auth", tags=["Авторизация и Личный кабинет"])

MEDIA_ROOT = Path(__file__).resolve().parent.parent / "media"
ALLOWED_IMAGE_TYPES = {"image/jpeg", "image/png", "image/webp", "image/gif"}


def _build_user_response(user: models.User) -> schemas.UserResponse:
    return schemas.UserResponse(
        id=user.id,
        email=user.email,
        full_name=user.full_name,
        bio=user.bio,
        avatar_url=user.avatar_url,
        preferred_region_id=user.preferred_region_id,
        role=user.role,
        is_active=user.is_active,
        created_at=user.created_at,
        favorite_card_ids=[c.id for c in user.favorite_cards],
        compare_card_ids=[c.id for c in user.compare_cards],
    )


@router.post("/register", response_model=schemas.TokenResponse, status_code=status.HTTP_201_CREATED)
def register(payload: schemas.UserRegister, db: Session = Depends(get_db)):
    email_normalized = payload.email.strip().lower()
    existing = db.query(models.User).filter(models.User.email == email_normalized).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Пользователь с таким email уже зарегистрирован",
        )

    # Если это самый первый пользователь в пустой БД — делаем его администратором автоматически
    is_first_user = db.query(models.User.id).first() is None
    role = "admin" if is_first_user else "user"

    user = models.User(
        email=email_normalized,
        hashed_password=hash_password(payload.password),
        full_name=payload.full_name.strip(),
        role=role,
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    token = create_access_token(user_id=user.id, role=user.role)
    return schemas.TokenResponse(
        access_token=token,
        user=_build_user_response(user),
    )


@router.post("/login", response_model=schemas.TokenResponse)
def login(payload: schemas.UserLogin, db: Session = Depends(get_db)):
    email_normalized = payload.email.strip().lower()
    user = db.query(models.User).filter(models.User.email == email_normalized).first()

    if not user or not verify_password(payload.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Неверный email или пароль",
        )

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Аккаунт заблокирован администратором",
        )

    token = create_access_token(user_id=user.id, role=user.role)
    return schemas.TokenResponse(
        access_token=token,
        user=_build_user_response(user),
    )


@router.get("/me", response_model=schemas.UserResponse)
def get_me(current_user: models.User = Depends(get_current_user)):
    return _build_user_response(current_user)


@router.patch("/me", response_model=schemas.UserResponse)
def update_me(
    payload: schemas.UserUpdate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    if payload.full_name is not None:
        current_user.full_name = payload.full_name.strip()
    if payload.bio is not None:
        current_user.bio = payload.bio.strip() or None
    if "preferred_region_id" in payload.model_fields_set:       
        current_user.preferred_region_id = payload.preferred_region_id 

    db.commit()
    db.refresh(current_user)
    return _build_user_response(current_user)


@router.post("/me/avatar", response_model=schemas.UserResponse)
def upload_avatar(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    if file.content_type not in ALLOWED_IMAGE_TYPES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Поддерживаются только изображения (JPG, PNG, WebP, GIF)",
        )

    avatars_dir = MEDIA_ROOT / "avatars"
    avatars_dir.mkdir(parents=True, exist_ok=True)

    ext = Path(file.filename or "avatar.png").suffix.lower() or ".png"
    filename = f"{uuid.uuid4().hex}{ext}"
    file_path = avatars_dir / filename

    with file_path.open("wb") as buffer:
        shutil.copyfileobj(file.file, buffer)

    current_user.avatar_url = f"/media/avatars/{filename}"
    db.commit()
    db.refresh(current_user)
    return _build_user_response(current_user)


@router.post("/me/password", status_code=status.HTTP_204_NO_CONTENT)
def change_password(
    payload: schemas.PasswordChange,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    if not verify_password(payload.current_password, current_user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Текущий пароль указан неверно",
        )

    current_user.hashed_password = hash_password(payload.new_password)
    db.commit()


@router.post("/me/favorites/sync", response_model=schemas.UserResponse)
def sync_favorites(
    card_ids: list[int],
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    if not card_ids:
        current_user.favorite_cards = []
    else:
        cards = db.query(models.BankCard).filter(models.BankCard.id.in_(card_ids)).all()
        current_user.favorite_cards = cards

    db.commit()
    db.refresh(current_user)
    return _build_user_response(current_user)


@router.post("/me/compare/sync", response_model=schemas.UserResponse)
def sync_compare(
    card_ids: list[int],
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    limited_ids = list(dict.fromkeys(card_ids))[:4]
    if not limited_ids:
        current_user.compare_cards = []
    else:
        cards = db.query(models.BankCard).filter(models.BankCard.id.in_(limited_ids)).all()
        cards_by_id = {c.id: c for c in cards}
        current_user.compare_cards = [cards_by_id[cid] for cid in limited_ids if cid in cards_by_id]

    db.commit()
    db.refresh(current_user)
    return _build_user_response(current_user)
