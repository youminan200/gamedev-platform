export interface DevLog {
  id: string;
  title: string;
  content?: string;
  image_url?: string;
  before_image_url?: string;
  code_snippet?: string;
  author: string;
  likes: number;
  views?: number;
  demo_url?: string;
  support_url?: string;
  series_title?: string;
  progress_pct?: number;
  post_category?: string;
  steam_app_id?: string;
  wishlist_clicks?: number;
  demo_plays?: number;
  demo_play_seconds?: number;
  is_pinned?: number | boolean;
  poll_question?: string;
  poll_option_a?: string;
  poll_option_b?: string;
  poll_votes_a?: number;
  poll_votes_b?: number;
  comment_count?: number;
  tags: string[];
  is_liked?: boolean;
  created_at?: string;
}

export interface DevLogCreateRequest {
  title: string;
  content?: string;
  image_url?: string;
  before_image_url?: string;
  demo_url?: string;
  poll_question?: string;
  poll_option_a?: string;
  poll_option_b?: string;
  series_title?: string;
  progress_pct?: number;
  post_category?: string;
  steam_app_id?: string;
  project_is_private?: boolean;
  tags: string[];
}

export interface Asset {
  id: string;
  title: string;
  description: string;
  category: '2D' | '3D' | 'Audio' | 'UI' | 'Code';
  license?: string;
  file_url?: string;
  image_url?: string;
  author: string;
  tags: string[];
  likes: number;
  downloads?: number;
  avg_rating: number;
  feedback_count: number;
  is_liked?: boolean;
  created_at?: string;
}

export interface AssetFeedback {
  id: string;
  asset_id: string;
  author: string;
  rating: number;
  feedback_type: string;
  content: string;
  created_at: string;
}

export interface UserProfile {
  user: {
    id: string;
    username: string;
    profile_image?: string;
    bio?: string;
    engine?: string;
    github_url?: string;
    steam_url?: string;
    itch_url?: string;
    support_url?: string;
    discord_webhook_url?: string;
    created_at: string;
  };
  stats: {
    devlog_count: number;
    asset_count: number;
    total_likes: number;
  };
  activity_days?: Array<{ date: string; count: number }>;
  streak_days?: number;
  badges?: Array<{ id: string; label: string; color: string }>;
  recent_devlogs: Array<{
    id: string;
    title: string;
    likes: number;
    comment_count?: number;
    image_url?: string;
    created_at: string;
  }>;
  recent_assets?: Array<{
    id: string;
    title: string;
    category: string;
    likes: number;
    image_url?: string;
    file_url?: string;
    created_at: string;
  }>;
}
