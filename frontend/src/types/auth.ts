export type UserRole = 'user' | 'author' | 'admin';

export interface UserProfile {
  id: number;
  email: string;
  full_name: string;
  bio: string | null;
  avatar_url: string | null;
  preferred_region_id: number | null;
  role: UserRole;
  is_active: boolean;
  created_at: string;
  favorite_card_ids: number[];
  compare_card_ids: number[];
}

export interface AuthResponse {
  access_token: string;
  token_type: string;
  user: UserProfile;
}
