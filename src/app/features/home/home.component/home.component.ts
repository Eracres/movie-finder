import {
  ChangeDetectorRef,
  Component,
  Inject,
  NgZone,
  OnInit,
  PLATFORM_ID,
} from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Params, Router } from '@angular/router';
import { finalize, take, timeout } from 'rxjs';
import { MovieService } from '../../../core/services/movie.service';
import { FavoritesService } from '../../../core/services/favorites.service';
import { SearchStateService } from '../../../core/services/search-state.service';
import {
  DEFAULT_FILTERS,
  DiscoverFilters,
  FilterOptions,
  GenreOption,
  hasActiveFilters,
  Movie,
  ProviderOption,
  RUNTIME_RANGES,
  RuntimeRange,
  SearchType,
  SORT_OPTIONS,
  SortOption,
  TV_STATUS_OPTIONS,
} from '../../../core/models/movie.model';
import { MovieCardComponent } from '../../../shared/components/movie-card/movie-card.component';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [CommonModule, FormsModule, MovieCardComponent],
  templateUrl: './home.component.html',
  styleUrls: ['./home.component.scss'],
})
export class HomeComponent implements OnInit {
  query = '';
  searchType: SearchType = 'movie';
  filters: DiscoverFilters = { ...DEFAULT_FILTERS, genreIds: [], providerIds: [] };
  movies: Movie[] = [];
  favorites: Movie[] = [];

  currentPage = 1;
  totalPages = 0;
  totalResults = 0;

  isLoading = false;
  errorMessage = '';
  hasSearched = false;
  filtersOpen = false;
  options: FilterOptions | null = null;

  readonly sortOptions = SORT_OPTIONS;
  readonly tvStatusOptions = TV_STATUS_OPTIONS;
  readonly runtimeOptions = Object.entries(RUNTIME_RANGES).map(
    ([value, range]) => ({ value: value as RuntimeRange, label: range.label })
  );
  readonly decades = [2020, 2010, 2000, 1990, 1980, 1970, 1960, 1950];
  readonly currentYear = new Date().getFullYear();

  constructor(
    private movieService: MovieService,
    private favoritesService: FavoritesService,
    private searchStateService: SearchStateService,
    private route: ActivatedRoute,
    private router: Router,
    private cdr: ChangeDetectorRef,
    private ngZone: NgZone,
    @Inject(PLATFORM_ID) private platformId: object
  ) {
    this.favorites = this.favoritesService.getFavorites();
  }

  ngOnInit(): void {
    if (!isPlatformBrowser(this.platformId)) return;
    this.loadFilterOptions();
    const params = this.route.snapshot.queryParams;
    if (Object.keys(params).length > 0) {
      this.applyQueryParams(params);
      this.load(this.currentPage);
      return;
    }
    const savedState = this.searchStateService.getState();
    if (savedState?.hasSearched) {
      this.query = savedState.query;
      this.searchType = savedState.searchType;
      this.movies = savedState.movies;
      this.currentPage = savedState.currentPage;
      this.totalPages = savedState.totalPages;
      this.totalResults = savedState.totalResults ?? savedState.movies.length;
      this.filters = savedState.filters ?? this.filters;
      this.hasSearched = true;
      this.cdr.detectChanges();
      return;
    }
    this.load(1);
  }

  get activeFilterCount(): number {
    const f = this.filters;
    return [
      f.yearFrom || f.yearTo || f.decade,
      f.country,
      f.language,
      f.runtime,
      f.genreIds.length,
      f.minRating > 0,
      f.minVotes > 0,
      f.sort !== DEFAULT_FILTERS.sort,
      f.providerIds.length,
      f.certification,
      f.tvStatus,
      f.includeAdult,
      f.onlyWithPoster,
    ].filter(Boolean).length;
  }

  get hasFilters(): boolean {
    return hasActiveFilters(this.filters);
  }

  get visibleGenres(): GenreOption[] {
    if (!this.options) return [];
    const genres =
      this.searchType === 'multi'
        ? this.options.genres
        : this.options.genres.filter((g) => g.mediaType === this.searchType);
    const seen = new Map<number, GenreOption>();
    for (const genre of genres) {
      if (!seen.has(genre.id)) seen.set(genre.id, genre);
    }
    return [...seen.values()].sort((a, b) =>
      a.name.localeCompare(b.name, 'es')
    );
  }

  get visibleProviders(): ProviderOption[] {
    if (!this.options) return [];
    const providers =
      this.searchType === 'multi'
        ? this.options.providers
        : this.options.providers.filter(
            (p) => p.mediaType === this.searchType
          );
    const seen = new Map<number, ProviderOption>();
    for (const provider of providers) {
      if (!seen.has(provider.id)) seen.set(provider.id, provider);
    }
    return [...seen.values()].slice(0, 18);
  }

  get searchModeHint(): boolean {
    return (
      !!this.query.trim() &&
      (!!this.filters.runtime ||
        this.filters.providerIds.length > 0 ||
        !!this.filters.certification ||
        !!this.filters.tvStatus)
    );
  }

  setSearchType(type: SearchType): void {
    this.searchType = type;
    this.load(1);
  }

  onSearch(page: number = 1): void {
    this.load(page);
  }

  applyFilters(): void {
    this.load(1);
  }

  clearFilters(): void {
    this.filters = { ...DEFAULT_FILTERS, genreIds: [], providerIds: [] };
    this.load(1);
  }

  toggleGenre(id: number): void {
    this.filters.genreIds = this.filters.genreIds.includes(id)
      ? this.filters.genreIds.filter((g) => g !== id)
      : [...this.filters.genreIds, id];
  }

  toggleProvider(id: number): void {
    this.filters.providerIds = this.filters.providerIds.includes(id)
      ? this.filters.providerIds.filter((p) => p !== id)
      : [...this.filters.providerIds, id];
  }

  genreName(id: number): string {
    return this.options?.genres.find((g) => g.id === id)?.name ?? `${id}`;
  }

  providerName(id: number): string {
    return this.options?.providers.find((p) => p.id === id)?.name ?? `${id}`;
  }

  countryName(code: string): string {
    return (
      this.options?.countries.find((c) => c.id === code)?.label ?? code
    );
  }

  languageName(code: string): string {
    return (
      this.options?.languages.find((l) => l.id === code)?.label ?? code
    );
  }

  runtimeLabel(): string {
    return this.filters.runtime
      ? RUNTIME_RANGES[this.filters.runtime].label
      : '';
  }

  nextPage(): void {
    if (this.currentPage < this.totalPages && !this.isLoading) {
      this.load(this.currentPage + 1);
    }
  }

  previousPage(): void {
    if (this.currentPage > 1 && !this.isLoading) {
      this.load(this.currentPage - 1);
    }
  }

  toggleFavorite(movie: Movie): void {
    this.favorites = this.favoritesService.toggleFavorite(movie);
    this.cdr.detectChanges();
  }

  isFavorite(movie: Movie): boolean {
    return this.favorites.some(
      (favorite) =>
        favorite.id === movie.id && favorite.media_type === movie.media_type
    );
  }

  trackMovie(_index: number, movie: Movie): string {
    return `${movie.media_type}-${movie.id}`;
  }

  private loadFilterOptions(): void {
    this.movieService
      .getFilterOptions()
      .pipe(take(1), timeout(10000))
      .subscribe({
        next: (options) => {
          this.ngZone.run(() => {
            this.options = options;
            this.cdr.detectChanges();
          });
        },
        error: () => {
          /* El panel sigue usable con los filtros básicos. */
        },
      });
  }

  private load(page: number): void {
    this.sanitizeFilters();
    this.isLoading = true;
    this.errorMessage = '';
    this.hasSearched = true;
    this.currentPage = page;
    this.syncUrl();
    this.cdr.detectChanges();

    const trimmedQuery = this.query.trim();
    const request = trimmedQuery
      ? this.movieService.searchMedia(
          trimmedQuery,
          this.searchType,
          page,
          this.filters
        )
      : this.movieService.discoverMedia(this.filters, this.searchType, page);

    request
      .pipe(
        take(1),
        timeout(10000),
        finalize(() => {
          this.ngZone.run(() => {
            this.isLoading = false;
            this.cdr.detectChanges();
          });
        })
      )
      .subscribe({
        next: (response) => {
          this.ngZone.run(() => {
            this.movies = response.results;
            this.totalPages = response.total_pages;
            this.totalResults = response.total_results;
            this.searchStateService.saveState({
              query: this.query,
              searchType: this.searchType,
              movies: this.movies,
              currentPage: this.currentPage,
              totalPages: this.totalPages,
              totalResults: this.totalResults,
              filters: this.filters,
              hasSearched: this.hasSearched,
            });
            this.cdr.detectChanges();
          });
        },
        error: (error) => {
          this.ngZone.run(() => {
            console.error('Search error:', error);
            this.errorMessage =
              'No se pudieron cargar los resultados. Inténtalo de nuevo.';
            this.movies = [];
            this.totalResults = 0;
            this.cdr.detectChanges();
          });
        },
      });
  }

  private sanitizeFilters(): void {
    const f = this.filters;
    const clampYear = (year: number | null) =>
      year && year >= 1900 && year <= this.currentYear + 2 ? year : null;
    f.yearFrom = clampYear(f.yearFrom);
    f.yearTo = clampYear(f.yearTo);
    if (f.yearFrom && f.yearTo && f.yearFrom > f.yearTo) {
      [f.yearFrom, f.yearTo] = [f.yearTo, f.yearFrom];
    }
    f.minRating = Math.min(10, Math.max(0, Number(f.minRating) || 0));
    f.minVotes = Math.max(0, Math.floor(Number(f.minVotes) || 0));
  }

  private syncUrl(): void {
    const f = this.filters;
    const queryParams: Params = {
      q: this.query.trim() || null,
      type: this.searchType !== 'movie' ? this.searchType : null,
      page: this.currentPage > 1 ? this.currentPage : null,
      from: f.yearFrom,
      to: f.yearTo,
      decade: f.decade,
      country: f.country || null,
      lang: f.language || null,
      runtime: f.runtime || null,
      genres: f.genreIds.length ? f.genreIds.join(',') : null,
      rating: f.minRating > 0 ? f.minRating : null,
      votes: f.minVotes > 0 ? f.minVotes : null,
      sort: f.sort !== DEFAULT_FILTERS.sort ? f.sort : null,
      providers: f.providerIds.length ? f.providerIds.join(',') : null,
      cert: f.certification || null,
      status: f.tvStatus || null,
      adult: f.includeAdult ? 1 : null,
      poster: f.onlyWithPoster ? 1 : null,
    };
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams,
      replaceUrl: true,
    });
  }

  private applyQueryParams(params: Params): void {
    const num = (value: unknown) => {
      const parsed = Number(value);
      return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
    };
    const ids = (value: unknown) =>
      typeof value === 'string'
        ? value
            .split(',')
            .map(Number)
            .filter((id) => Number.isFinite(id) && id > 0)
        : [];
    this.query = typeof params['q'] === 'string' ? params['q'] : '';
    this.searchType =
      params['type'] === 'tv' || params['type'] === 'multi'
        ? params['type']
        : 'movie';
    this.currentPage = num(params['page']) ?? 1;
    this.filters = {
      yearFrom: num(params['from']),
      yearTo: num(params['to']),
      decade: num(params['decade']),
      country: typeof params['country'] === 'string' ? params['country'] : '',
      language: typeof params['lang'] === 'string' ? params['lang'] : '',
      runtime: (['short', 'medium', 'long', 'epic'].includes(
        params['runtime']
      )
        ? params['runtime']
        : '') as RuntimeRange,
      genreIds: ids(params['genres']),
      minRating: num(params['rating']) ?? 0,
      minVotes: num(params['votes']) ?? 0,
      sort: (SORT_OPTIONS.some((o) => o.value === params['sort'])
        ? params['sort']
        : DEFAULT_FILTERS.sort) as SortOption,
      providerIds: ids(params['providers']),
      certification:
        typeof params['cert'] === 'string' ? params['cert'] : '',
      tvStatus:
        typeof params['status'] === 'string' ? params['status'] : '',
      includeAdult: params['adult'] === '1',
      onlyWithPoster: params['poster'] === '1',
    };
    this.filtersOpen = this.hasFilters;
  }
}
