export interface CardTypeOption {
  slug: string;
  name: string;
}

export interface BankCard {
  id: number;
  name: string;
  bank_name: string;
  card_type: string;
  annual_fee: number;
  cashback_percent: number;
  apply_url: string;
  image_url: string | null;
  card_image_url: string | null;
}
