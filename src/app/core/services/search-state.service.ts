import { isPlatformBrowser } from '@angular/common';
import { Inject, Injectable, PLATFORM_ID } from '@angular/core';
import {
  DiscoverFilters,
  Movie,
  SearchType,
} from '../models/movie.model';

type SearchState = {
  query: string;
  searchType: SearchType;
  movies: Movie[];
  currentPage: number;
  totalPages: number;
  totalResults?: number;
  filters?: DiscoverFilters;
  hasSearched: boolean;
};

@Injectable({
  providedIn: 'root',
})
export class SearchStateService {
  private readonly storageKey = 'movie-finder-search-state';

  constructor(@Inject(PLATFORM_ID) private platformId: object) {}

  private get canUseStorage(): boolean {
    return isPlatformBrowser(this.platformId);
  }

  saveState(state: SearchState): void {
    if (!this.canUseStorage) return;

    sessionStorage.setItem(this.storageKey, JSON.stringify(state));
  }

  getState(): SearchState | null {
    if (!this.canUseStorage) return null;

    try {
      const storedState = sessionStorage.getItem(this.storageKey);
      if (!storedState) return null;

      const parsed: unknown = JSON.parse(storedState);
      return this.isSearchState(parsed) ? parsed : null;
    } catch {
      return null;
    }
  }

  clearState(): void {
    if (!this.canUseStorage) return;

    sessionStorage.removeItem(this.storageKey);
  }

  private isSearchState(value: unknown): value is SearchState {
    if (!value || typeof value !== 'object') return false;

    const state = value as Partial<SearchState>;
    return (
      typeof state.query === 'string' &&
      (state.searchType === 'movie' ||
        state.searchType === 'tv' ||
        state.searchType === 'multi') &&
      Array.isArray(state.movies) &&
      typeof state.currentPage === 'number' &&
      typeof state.totalPages === 'number' &&
      typeof state.hasSearched === 'boolean'
    );
  }
}
