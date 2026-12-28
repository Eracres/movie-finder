import { isPlatformBrowser } from '@angular/common';
import { Inject, Injectable, PLATFORM_ID } from '@angular/core';
import { MediaType, Movie } from '../models/movie.model';

@Injectable({
  providedIn: 'root',
})
export class FavoritesService {
  private readonly storageKey = 'movie-finder-favorites';

  constructor(@Inject(PLATFORM_ID) private platformId: object) {}

  private get canUseLocalStorage(): boolean {
    return isPlatformBrowser(this.platformId);
  }

  getFavorites(): Movie[] {
    if (!this.canUseLocalStorage) {
      return [];
    }

    try {
      const storedFavorites = localStorage.getItem(this.storageKey);
      if (!storedFavorites) return [];

      const parsed: unknown = JSON.parse(storedFavorites);
      return Array.isArray(parsed) ? parsed.filter(this.isMovie) : [];
    } catch {
      return [];
    }
  }

  isFavorite(movieId: number, mediaType: MediaType): boolean {
    return this.getFavorites().some(
      (movie) => movie.id === movieId && movie.media_type === mediaType,
    );
  }

  toggleFavorite(movie: Movie): Movie[] {
    if (!this.canUseLocalStorage) {
      return [];
    }

    const favorites = this.getFavorites();
    const exists = favorites.some(
      (item) => item.id === movie.id && item.media_type === movie.media_type,
    );

    const updatedFavorites = exists
      ? favorites.filter(
          (item) =>
            !(item.id === movie.id && item.media_type === movie.media_type),
        )
      : [...favorites, movie];

    localStorage.setItem(this.storageKey, JSON.stringify(updatedFavorites));

    return updatedFavorites;
  }

  private isMovie(value: unknown): value is Movie {
    if (!value || typeof value !== 'object') return false;

    const movie = value as Partial<Movie>;
    return (
      typeof movie.id === 'number' &&
      typeof movie.title === 'string' &&
      typeof movie.overview === 'string' &&
      (typeof movie.poster_path === 'string' || movie.poster_path === null) &&
      typeof movie.release_date === 'string' &&
      typeof movie.vote_average === 'number' &&
      (movie.media_type === 'movie' || movie.media_type === 'tv')
    );
  }
}
