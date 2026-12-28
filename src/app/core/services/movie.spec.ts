import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { MovieService } from './movie.service';
import { DEFAULT_FILTERS } from '../models/movie.model';

describe('MovieService', () => {
  let service: MovieService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(MovieService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('should build poster URLs and placeholders', () => {
    expect(service.getPosterUrl('/poster.jpg')).toContain('/poster.jpg');
    expect(service.getPosterUrl(null)).toContain('placehold.co');
  });

  it('should send advanced discover filters for movies', () => {
    service
      .discoverMedia(
        {
          ...DEFAULT_FILTERS,
          yearFrom: 1990,
          yearTo: 1999,
          country: 'ES',
          language: 'es',
          runtime: 'medium',
          genreIds: [35, 10759],
          minRating: 7,
          minVotes: 200,
          providerIds: [8],
          certification: '12',
        },
        'movie',
        2
      )
      .subscribe();

    const req = httpMock.expectOne((r) => r.url.endsWith('/discover/movie'));
    const params = req.request.params;
    expect(params.get('primary_release_date.gte')).toBe('1990-01-01');
    expect(params.get('primary_release_date.lte')).toBe('1999-12-31');
    expect(params.get('with_origin_country')).toBe('ES');
    expect(params.get('with_original_language')).toBe('es');
    expect(params.get('with_runtime.gte')).toBe('90');
    expect(params.get('with_runtime.lte')).toBe('120');
    // 10759 es un género solo de series y no debe enviarse a películas.
    expect(params.get('with_genres')).toBe('35');
    expect(params.get('vote_average.gte')).toBe('7');
    expect(params.get('vote_count.gte')).toBe('200');
    expect(params.get('watch_region')).toBe('ES');
    expect(params.get('with_watch_providers')).toBe('8');
    expect(params.get('certification_country')).toBe('ES');
    expect(params.get('certification.lte')).toBe('12');
    expect(params.get('include_adult')).toBe('false');
    req.flush({ page: 2, results: [], total_pages: 1, total_results: 0 });
  });

  it('should map tv sort, dates and status in discover', () => {
    service
      .discoverMedia(
        {
          ...DEFAULT_FILTERS,
          decade: 2010,
          sort: 'release_date.desc',
          tvStatus: '3',
        },
        'tv'
      )
      .subscribe();

    const req = httpMock.expectOne((r) => r.url.endsWith('/discover/tv'));
    expect(req.request.params.get('first_air_date.gte')).toBe('2010-01-01');
    expect(req.request.params.get('first_air_date.lte')).toBe('2019-12-31');
    expect(req.request.params.get('sort_by')).toBe('first_air_date.desc');
    expect(req.request.params.get('with_status')).toBe('3');
    req.flush({ page: 1, results: [], total_pages: 1, total_results: 0 });
  });

  it('should apply client filters when searching by title', () => {
    let titles: string[] = [];
    service
      .searchMedia('demo', 'movie', 1, {
        ...DEFAULT_FILTERS,
        yearFrom: 2000,
        minRating: 7,
        onlyWithPoster: true,
      })
      .subscribe((response) => {
        titles = response.results.map((movie) => movie.title);
      });

    const req = httpMock.expectOne((r) => r.url.endsWith('/search/movie'));
    req.flush({
      page: 1,
      total_pages: 1,
      total_results: 3,
      results: [
        {
          id: 1,
          title: 'Válida',
          poster_path: '/a.jpg',
          release_date: '2001-01-01',
          vote_average: 8,
        },
        {
          id: 2,
          title: 'Antigua',
          poster_path: '/b.jpg',
          release_date: '1990-01-01',
          vote_average: 9,
        },
        {
          id: 3,
          title: 'Sin póster',
          poster_path: null,
          release_date: '2020-01-01',
          vote_average: 9,
        },
      ],
    });
    expect(titles).toEqual(['Válida']);
  });
});
