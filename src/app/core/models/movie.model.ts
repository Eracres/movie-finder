export type SearchType = 'movie' | 'tv' | 'multi';
export type MediaType = 'movie' | 'tv';

export interface Movie {
  id: number;
  title: string;
  overview: string;
  poster_path: string | null;
  release_date: string;
  vote_average: number;
  media_type: MediaType;
  vote_count?: number;
  popularity?: number;
  genre_ids?: number[];
  original_language?: string;
  origin_country?: string[];
  adult?: boolean;
}

export interface MovieSearchResponse {
  page: number;
  results: Movie[];
  total_pages: number;
  total_results: number;
}

export type SortOption =
  | 'popularity.desc'
  | 'vote_average.desc'
  | 'release_date.desc'
  | 'release_date.asc'
  | 'revenue.desc';

export type RuntimeRange = '' | 'short' | 'medium' | 'long' | 'epic';

export interface DiscoverFilters {
  yearFrom: number | null;
  yearTo: number | null;
  decade: number | null;
  country: string;
  language: string;
  runtime: RuntimeRange;
  genreIds: number[];
  minRating: number;
  minVotes: number;
  sort: SortOption;
  providerIds: number[];
  certification: string;
  tvStatus: string;
  includeAdult: boolean;
  onlyWithPoster: boolean;
}

export const DEFAULT_FILTERS: DiscoverFilters = {
  yearFrom: null,
  yearTo: null,
  decade: null,
  country: '',
  language: '',
  runtime: '',
  genreIds: [],
  minRating: 0,
  minVotes: 0,
  sort: 'popularity.desc',
  providerIds: [],
  certification: '',
  tvStatus: '',
  includeAdult: false,
  onlyWithPoster: false,
};

export interface FilterOption {
  id: string;
  label: string;
}

export interface GenreOption {
  id: number;
  name: string;
  mediaType: MediaType;
}

export interface ProviderOption {
  id: number;
  name: string;
  logoPath: string | null;
  mediaType: MediaType;
}

export interface FilterOptions {
  genres: GenreOption[];
  providers: ProviderOption[];
  countries: FilterOption[];
  languages: FilterOption[];
  certifications: FilterOption[];
}

export const RUNTIME_RANGES: Record<
  Exclude<RuntimeRange, ''>,
  { label: string; min?: number; max?: number }
> = {
  short: { label: 'Menos de 90 min', max: 89 },
  medium: { label: '90–120 min', min: 90, max: 120 },
  long: { label: '120–150 min', min: 121, max: 150 },
  epic: { label: 'Más de 150 min', min: 151 },
};

export const SORT_OPTIONS: { value: SortOption; label: string }[] = [
  { value: 'popularity.desc', label: 'Más populares' },
  { value: 'vote_average.desc', label: 'Mejor valoradas' },
  { value: 'release_date.desc', label: 'Más recientes' },
  { value: 'release_date.asc', label: 'Más antiguas' },
  { value: 'revenue.desc', label: 'Mayor recaudación (películas)' },
];

export const TV_STATUS_OPTIONS: FilterOption[] = [
  { id: '0', label: 'En emisión' },
  { id: '2', label: 'En producción' },
  { id: '3', label: 'Finalizada' },
  { id: '4', label: 'Cancelada' },
  { id: '1', label: 'Planeada' },
];

export function hasActiveFilters(filters: DiscoverFilters): boolean {
  return (
    filters.yearFrom !== null ||
    filters.yearTo !== null ||
    filters.decade !== null ||
    !!filters.country ||
    !!filters.language ||
    !!filters.runtime ||
    filters.genreIds.length > 0 ||
    filters.minRating > 0 ||
    filters.minVotes > 0 ||
    filters.sort !== DEFAULT_FILTERS.sort ||
    filters.providerIds.length > 0 ||
    !!filters.certification ||
    !!filters.tvStatus ||
    filters.includeAdult ||
    filters.onlyWithPoster
  );
}
