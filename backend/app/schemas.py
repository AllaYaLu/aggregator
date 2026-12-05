from datetime import date, datetime

from pydantic import BaseModel, EmailStr, Field


class RegionResponse(BaseModel):
    id: int
    code: str
    name: str

    class Config:
        from_attributes = True


class CardTypeResponse(BaseModel):
    slug: str
    name: str
    icon: str | None = None

    class Config:
        from_attributes = True


class CardBadgeResponse(BaseModel):
    id: int
    name: str
    bg_color: str
    text_color: str

    class Config:
        from_attributes = True


class ExtraConditionItem(BaseModel):
    label: str
    value: str
    is_highlighted: bool = False


class CardBase(BaseModel):
    name: str = Field(..., min_length=2, max_length=100)
    bank_name: str = Field(..., min_length=2, max_length=100)
    card_type: str = Field(..., min_length=2, max_length=50)
    annual_fee: int = Field(default=0, ge=0)
    cashback_percent: float = Field(default=0.0, ge=0.0, le=100.0)
    interest_rate: float = Field(default=0.0, ge=0.0, le=100.0)
    grace_period: int = Field(default=0, ge=0)
    cashback_categories: str | None = None
    description: str | None = None
    promo_text: str | None = None
    promo_until: date | None = None
    extra_conditions: list[ExtraConditionItem] = Field(default_factory=list)
    availability_mode: str = Field(default="all")
    is_featured: bool = True
    sort_order: int = 100
    apply_url: str
    image_url: str | None = None
    card_image_url: str | None = None


class CardCreate(CardBase):
    pass


class CardResponse(CardBase):
    id: int
    badge: CardBadgeResponse | None = None
    regions: list[RegionResponse] = Field(default_factory=list)

    class Config:
        from_attributes = True


class UserRegister(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=6, max_length=128)
    full_name: str = Field(..., min_length=2, max_length=150)


class UserLogin(BaseModel):
    email: EmailStr
    password: str


class UserUpdate(BaseModel):
    full_name: str | None = Field(default=None, min_length=2, max_length=150)
    bio: str | None = Field(default=None, max_length=300)
    preferred_region_id: int | None = None


class PasswordChange(BaseModel):
    current_password: str
    new_password: str = Field(..., min_length=6, max_length=128)


class UserResponse(BaseModel):
    id: int
    email: EmailStr
    full_name: str
    bio: str | None = None
    avatar_url: str | None = None
    role: str
    is_active: bool
    created_at: datetime
    favorite_card_ids: list[int] = Field(default_factory=list)
    preferred_region_id: int | None = None
    compare_card_ids: list[int] = Field(default_factory=list)

    class Config:
        from_attributes = True


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse
    
    
class AuthorShort(BaseModel):
    id: int
    full_name: str
    bio: str | None = None
    avatar_url: str | None = None

    class Config:
        from_attributes = True


class CommentCreate(BaseModel):
    content: str = Field(..., min_length=1, max_length=2000)


class CommentResponse(BaseModel):
    id: int
    content: str
    article_id: int
    author: AuthorShort
    created_at: datetime

    class Config:
        from_attributes = True


class ArticleCreate(BaseModel):
    title: str = Field(..., min_length=3, max_length=250)
    excerpt: str | None = Field(default=None, max_length=500)
    content: str = Field(..., min_length=1)
    cover_url: str | None = None
    category: str = Field(default="Обзоры карт", max_length=80)
    is_published: bool = False


class ArticleUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=3, max_length=250)
    excerpt: str | None = Field(default=None, max_length=500)
    content: str | None = Field(default=None, min_length=1)
    cover_url: str | None = None
    category: str | None = Field(default=None, max_length=80)
    is_published: bool | None = None


class ArticleListItem(BaseModel):
    id: int
    title: str
    slug: str
    excerpt: str | None = None
    cover_url: str | None = None
    category: str
    is_published: bool
    views_count: int
    comments_count: int = 0
    author: AuthorShort
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class ArticleDetail(ArticleListItem):
    content: str
    comments: list[CommentResponse] = Field(default_factory=list)
