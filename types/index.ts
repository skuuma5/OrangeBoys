import type { WatchlistStatus } from '@/lib/watchlist-status';

export type ContentType = 'movie' | 'series' | 'anime';

export interface Content {
  id: string;
  title: string;
  originalTitle?: string;
  description: string;
  type: ContentType;
  releaseDate: string;
  fullReleaseDate?: string;
  rating: number;
  duration?: string;
  genres: string[];
  backdropUrl: string;
  posterUrl: string;
  hasBackdrop?: boolean;
  hasPoster?: boolean;
  titleLogo?: string;
  trailerUrl?: string;
  status?: string;
  watchStatus?: WatchlistStatus;
  seasons?: number;
  episodes?: number;
}

export interface User {
  id: string;
  name: string;
  email: string;
  avatarUrl?: string;
  watchlist: string[];
}
