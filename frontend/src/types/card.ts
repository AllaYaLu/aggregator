export interface RegionOption {
  id: number;
  code: string;
  name: string;
}

export interface CardTypeOption {
  slug: string;
  name: string;
  icon: string | null;
}

export interface CardBadge {
  id: number;
  name: string;
  bg_color: string;
  text_color: string;
}

export interface ExtraConditionItem {
  label: string;
  value: string;
  is_highlighted: boolean;
}

export interface BankCard {
  id: number;
  name: string;
  bank_name: string;
  card_type: string;
  badge: CardBadge | null;
  annual_fee: number;
  cashback_percent: number;
  interest_rate: number;
  grace_period: number;
  cashback_categories: string | null;
  description: string | null;
  promo_text: string | null;
  promo_until: string | null;
  extra_conditions: ExtraConditionItem[];
  availability_mode: 'all' | 'include' | 'exclude' | string;
  regions: RegionOption[];
  is_featured: boolean;
  sort_order: number;
  apply_url: string;
  image_url: string | null;
  card_image_url: string | null;
}
