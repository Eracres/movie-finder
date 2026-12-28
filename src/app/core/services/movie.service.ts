import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { forkJoin, map, Observable, of, OperatorFunction } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { environment } from '../../../environments/environment';
import {
  DiscoverFilters,
  FilterOptions,
  GenreOption,
  MovieSearchResponse,
  Movie,
  FilterOption,
  ProviderOption,
  RUNTIME_RANGES,
  SearchType,
  MediaType,
} from '../models/movie.model';

type TmdbRawResult = {
  id: number;
  title?: string;
  name?: string;
  overview?: string;
  poster_path: string | null;
  release_date?: string;
  first_air_date?: string;
  vote_average?: number;
  vote_count?: number;
  popularity?: number;
  genre_ids?: number[];
  original_language?: string;
  origin_country?: string[];
  adult?: boolean;
};

type TmdbRawResponse = {
  page: number;
  results: TmdbRawResult[];
  total_pages: number;
  total_results: number;
};

type TmdbGenreResponse = { genres: { id: number; name: string }[] };
type TmdbProviderResponse = {
  results: {
    provider_id: number;
    provider_name: string;
    logo_path: string | null;
    display_priority?: number;
  }[];
};
type TmdbCountry = { iso_3166_1: string; native_name?: string; english_name: string };
type TmdbLanguage = { iso_639_1: string; name?: string; english_name: string };
type TmdbCertification = {
  certification: string;
  meaning: string;
  order: number;
};
type TmdbCertificationResponse = {
  certifications: Record<string, TmdbCertification[]>;
};

const MOVIE_GENRE_IDS = new Set([
  28, 12, 16, 35, 80, 99, 18, 10751, 14, 36, 27, 10402, 9648, 10749, 878,
  10770, 53, 10752, 37,
]);
const TV_GENRE_IDS = new Set([
  10759, 16, 35, 80, 99, 18, 10751, 10762, 9648, 10763, 10764, 10765,
  10766, 10767, 10768, 37,
]);

@Injectable({
  providedIn: 'root',
})
export class MovieService {
  private readonly apiUrl = environment.tmdbApiUrl;
  private readonly apiKey = environment.tmdbApiKey;
  private readonly imageBaseUrl = 'https://image.tmdb.org/t/p/w500';

  constructor(private http: HttpClient) {}

  private baseParams(page?: number): HttpParams {
    let params = new HttpParams()
      .set('api_key', this.apiKey)
      .set('language', 'es-ES');
    if (page) params = params.set('page', page);
    return params;
  }

  searchMedia(
    query: string,
    searchType: SearchType = 'movie',
    page: number = 1,
    filters?: DiscoverFilters
  ): Observable<MovieSearchResponse> {
    const params = this.baseParams(page)
      .set('query', query)
      .set('include_adult', filters?.includeAdult ?? false);

    const request = (type: MediaType) =>
      this.http
        .get<TmdbRawResponse>(`${this.apiUrl}/search/${type}`, { params })
        .pipe(map((r) => this.toResponse(r, type, page)));

    if (searchType !== 'multi') {
      return request(searchType).pipe(
        map((r) => this.applyClientFilters(r, filters))
      );
    }
    return forkJoin({ movies: request('movie'), series: request('tv') }).pipe(
      map(({ movies, series }) =>
        this.applyClientFilters(
          {
            page,
            results: [...movies.results, ...series.results].sort(
              (a, b) => (b.popularity ?? 0) - (a.popularity ?? 0)
            ),
            total_pages: Math.max(movies.total_pages, series.total_pages),
            total_results: movies.total_results + series.total_results,
          },
          filters
        )
      )
    );
  }

  searchMovies(query: string, page: number = 1): Observable<MovieSearchResponse> {
    return this.searchMedia(query, 'movie', page);
  }

  /** Explora con filtros usando discover/movie y/o discover/tv de TMDB. */
  discoverMedia(
    filters: DiscoverFilters,
    searchType: SearchType = 'movie',
    page: number = 1
  ): Observable<MovieSearchResponse> {
    const request = (type: MediaType) =>
      this.http
        .get<TmdbRawResponse>(`${this.apiUrl}/discover/${type}`, {
          params: this.discoverParams(filters, type, page),
        })
        .pipe(map((r) => this.toResponse(r, type, page)));

    if (searchType !== 'multi') {
      return request(searchType).pipe(
        map((r) => this.applyPosterFilter(r, filters))
      );
    }
    return forkJoin({ movies: request('movie'), series: request('tv') }).pipe(
      map(({ movies, series }) =>
        this.applyPosterFilter(
          {
            page,
            results: this.sortCombined(
              [...movies.results, ...series.results],
              filters
            ),
            total_pages: Math.max(movies.total_pages, series.total_pages),
            total_results: movies.total_results + series.total_results,
          },
          filters
        )
      )
    );
  }

  getFilterOptions(): Observable<FilterOptions> {
    const params = this.baseParams();
    const providerParams = params.set('watch_region', 'ES');
    const empty = <T>(value: T): OperatorFunction<T, T> =>
      catchError(() => of(value));

    return forkJoin({
      movieGenres: this.http
        .get<TmdbGenreResponse>(`${this.apiUrl}/genre/movie/list`, { params })
        .pipe(empty<TmdbGenreResponse>({ genres: [] })),
      tvGenres: this.http
        .get<TmdbGenreResponse>(`${this.apiUrl}/genre/tv/list`, { params })
        .pipe(empty<TmdbGenreResponse>({ genres: [] })),
      movieProviders: this.http
        .get<TmdbProviderResponse>(`${this.apiUrl}/watch/providers/movie`, {
          params: providerParams,
        })
        .pipe(empty<TmdbProviderResponse>({ results: [] })),
      tvProviders: this.http
        .get<TmdbProviderResponse>(`${this.apiUrl}/watch/providers/tv`, {
          params: providerParams,
        })
        .pipe(empty<TmdbProviderResponse>({ results: [] })),
      countries: this.http
        .get<TmdbCountry[]>(`${this.apiUrl}/configuration/countries`, {
          params,
        })
        .pipe(empty<TmdbCountry[]>([])),
      languages: this.http
        .get<TmdbLanguage[]>(`${this.apiUrl}/configuration/languages`, {
          params,
        })
        .pipe(empty<TmdbLanguage[]>([])),
      certifications: this.http
        .get<TmdbCertificationResponse>(
          `${this.apiUrl}/certification/movie/list`,
          { params }
        )
        .pipe(
          empty<TmdbCertificationResponse>({ certifications: {} })
        ),
    }).pipe(
      map((data) => ({
        genres: [
          ...data.movieGenres.genres.map(
            (g): GenreOption => ({ ...g, mediaType: 'movie' })
          ),
          ...data.tvGenres.genres.map(
            (g): GenreOption => ({ ...g, mediaType: 'tv' })
          ),
        ],
        providers: [
          ...this.toProviders(data.movieProviders, 'movie'),
          ...this.toProviders(data.tvProviders, 'tv'),
        ],
        countries: data.countries
          .map((c: TmdbCountry): FilterOption => ({
            id: c.iso_3166_1,
            label: c.native_name || c.english_name,
          }))
          .sort((a: FilterOption, b: FilterOption) =>
            a.label.localeCompare(b.label, 'es')
          ),
        languages: data.languages
          .filter((l: TmdbLanguage) => l.iso_639_1 && l.iso_639_1 !== 'xx')
          .map((l: TmdbLanguage): FilterOption => ({
            id: l.iso_639_1,
            label: l.name || l.english_name,
          }))
          .sort((a: FilterOption, b: FilterOption) =>
            a.label.localeCompare(b.label, 'es')
          ),
        certifications: (data.certifications.certifications['ES'] ?? [])
          .slice()
          .sort(
            (a: TmdbCertification, b: TmdbCertification) => a.order - b.order
          )
          .map((c: TmdbCertification): FilterOption => ({
            id: c.certification,
            label: c.meaning
              ? `${c.certification} — ${c.meaning}`
              : c.certification,
          })),
      }))
    );
  }

  getMovieDetails(id: string): Observable<Movie> {
    return this.getMediaDetails(id, 'movie');
  }

  getMediaDetails(id: string, type: MediaType): Observable<Movie> {
    return this.http
      .get<TmdbRawResult>(`${this.apiUrl}/${type}/${id}`, {
        params: this.baseParams(),
      })
      .pipe(map((item) => this.normalizeResult(item, type)));
  }

  getPosterUrl(path: string | null): string {
    if (!path) {
      return 'https://placehold.co/500x750/111827/E5E7EB?text=Sin+imagen';
    }
    return `${this.imageBaseUrl}${path}`;
  }

  private discoverParams(
    filters: DiscoverFilters,
    type: MediaType,
    page: number
  ): HttpParams {
    let params = this.baseParams(page)
      .set('include_adult', filters.includeAdult)
      .set('sort_by', this.sortParam(filters, type));

    const [yearFrom, yearTo] = this.yearRange(filters);
    const dateField =
      type === 'movie' ? 'primary_release_date' : 'first_air_date';
    if (yearFrom) params = params.set(`${dateField}.gte`, `${yearFrom}-01-01`);
    if (yearTo) params = params.set(`${dateField}.lte`, `${yearTo}-12-31`);

    if (filters.country) {
      params = params.set('with_origin_country', filters.country);
    }
    if (filters.language) {
      params = params.set('with_original_language', filters.language);
    }
    if (filters.runtime) {
      const range = RUNTIME_RANGES[filters.runtime];
      if (range.min) params = params.set('with_runtime.gte', range.min);
      if (range.max) params = params.set('with_runtime.lte', range.max);
    }
    const genreIds = filters.genreIds.filter((id) =>
      (type === 'movie' ? MOVIE_GENRE_IDS : TV_GENRE_IDS).has(id)
    );
    if (genreIds.length) {
      params = params.set('with_genres', genreIds.join(','));
    }
    if (filters.minRating > 0) {
      params = params.set('vote_average.gte', filters.minRating);
    }
    if (filters.minVotes > 0) {
      params = params.set('vote_count.gte', filters.minVotes);
    }
    if (filters.providerIds.length) {
      params = params
        .set('watch_region', 'ES')
        .set('with_watch_providers', filters.providerIds.join('|'))
        .set(
          'with_watch_monetization_types',
          'flatrate|free|ads|rent|buy'
        );
    }
    if (type === 'movie' && filters.certification) {
      params = params
        .set('certification_country', 'ES')
        .set('certification.lte', filters.certification);
    }
    if (type === 'tv' && filters.tvStatus) {
      params = params.set('with_status', filters.tvStatus);
    }
    return params;
  }

  private sortParam(filters: DiscoverFilters, type: MediaType): string {
    switch (filters.sort) {
      case 'release_date.desc':
        return type === 'movie'
          ? 'primary_release_date.desc'
          : 'first_air_date.desc';
      case 'release_date.asc':
        return type === 'movie'
          ? 'primary_release_date.asc'
          : 'first_air_date.asc';
      case 'revenue.desc':
        return type === 'movie' ? 'revenue.desc' : 'popularity.desc';
      default:
        return filters.sort;
    }
  }

  private yearRange(
    filters: DiscoverFilters
  ): [number | null, number | null] {
    if (filters.decade) return [filters.decade, filters.decade + 9];
    return [filters.yearFrom, filters.yearTo];
  }

  /**
   * Con búsqueda por título TMDB no admite la mayoría de filtros de
   * discover, así que se aplican en cliente los que los datos permiten.
   * Duración, plataforma, certificación y estado de serie solo se aplican
   * al explorar sin texto.
   */
  private applyClientFilters(
    response: MovieSearchResponse,
    filters?: DiscoverFilters
  ): MovieSearchResponse {
    if (!filters) return response;
    const [yearFrom, yearTo] = this.yearRange(filters);
    const results = response.results.filter((movie) => {
      const year = Number(movie.release_date?.slice(0, 4)) || null;
      if (yearFrom && (!year || year < yearFrom)) return false;
      if (yearTo && (!year || year > yearTo)) return false;
      if (
        filters.genreIds.length &&
        !filters.genreIds.every((id) => movie.genre_ids?.includes(id))
      ) {
        return false;
      }
      if (
        filters.language &&
        movie.original_language !== filters.language
      ) {
        return false;
      }
      if (
        filters.country &&
        movie.media_type === 'tv' &&
        !movie.origin_country?.includes(filters.country)
      ) {
        return false;
      }
      if (movie.vote_average < filters.minRating) return false;
      if ((movie.vote_count ?? 0) < filters.minVotes) return false;
      if (!filters.includeAdult && movie.adult) return false;
      if (filters.onlyWithPoster && !movie.poster_path) return false;
      return true;
    });
    return { ...response, results: this.sortCombined(results, filters) };
  }

  private applyPosterFilter(
    response: MovieSearchResponse,
    filters: DiscoverFilters
  ): MovieSearchResponse {
    if (!filters.onlyWithPoster) return response;
    return {
      ...response,
      results: response.results.filter((m) => !!m.poster_path),
    };
  }

  private sortCombined(
    results: Movie[],
    filters: DiscoverFilters
  ): Movie[] {
    const sorted = [...results];
    switch (filters.sort) {
      case 'vote_average.desc':
        return sorted.sort((a, b) => b.vote_average - a.vote_average);
      case 'release_date.desc':
        return sorted.sort((a, b) =>
          (b.release_date || '').localeCompare(a.release_date || '')
        );
      case 'release_date.asc':
        return sorted.sort((a, b) =>
          (a.release_date || '9999').localeCompare(b.release_date || '9999')
        );
      default:
        return sorted.sort(
          (a, b) => (b.popularity ?? 0) - (a.popularity ?? 0)
        );
    }
  }

  private toProviders(
    response: TmdbProviderResponse,
    mediaType: MediaType
  ): ProviderOption[] {
    return response.results
      .slice()
      .sort(
        (a, b) => (a.display_priority ?? 999) - (b.display_priority ?? 999)
      )
      .slice(0, 24)
      .map((p) => ({
        id: p.provider_id,
        name: p.provider_name,
        logoPath: p.logo_path,
        mediaType,
      }));
  }

  private toResponse(
    response: TmdbRawResponse,
    type: MediaType,
    page: number
  ): MovieSearchResponse {
    return {
      page: response.page ?? page,
      total_pages: response.total_pages,
      total_results: response.total_results,
      results: response.results.map((item) =>
        this.normalizeResult(item, type)
      ),
    };
  }

  private normalizeResult(item: TmdbRawResult, mediaType: MediaType): Movie {
    return {
      id: item.id,
      title: item.title ?? item.name ?? 'Sin título',
      overview: item.overview ?? 'Sin descripción disponible.',
      poster_path: item.poster_path ?? null,
      release_date: item.release_date ?? item.first_air_date ?? '',
      vote_average: item.vote_average ?? 0,
      media_type: mediaType,
      vote_count: item.vote_count ?? 0,
      popularity: item.popularity ?? 0,
      genre_ids: item.genre_ids ?? [],
      original_language: item.original_language ?? '',
      origin_country: item.origin_country ?? [],
      adult: item.adult ?? false,
    };
  }
}
