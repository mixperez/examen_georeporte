import type { HttpErrorResponse } from '@angular/common/http';
import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { TimeoutError } from 'rxjs';
import type { MockInstance } from 'vitest';
import { vi } from 'vitest';

import { environment } from '../../environments/environment';
import { httpInterceptor } from './http.interceptor';

const URL = `${environment.apiUrl}/reports`;

describe('httpInterceptor', () => {
  let http: HttpClient;
  let httpMock: HttpTestingController;
  let logSpy: MockInstance<typeof console.log>;

  beforeEach(() => {
    // Temporizadores simulados: el timeout de 10 s y la espera entre reintentos
    // se avanzan a mano, sin esperar tiempo real.
    vi.useFakeTimers();
    logSpy = vi.spyOn(console, 'log').mockImplementation(() => undefined);

    TestBed.configureTestingModule({
      providers: [provideHttpClient(withInterceptors([httpInterceptor])), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpClient);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  function failNextRequest(status = 503) {
    httpMock.expectOne(URL).flush(null, { status, statusText: 'Service Unavailable' });
  }

  it('adds the common Accept: application/json header', () => {
    http.get(URL).subscribe();

    const req = httpMock.expectOne(URL);
    expect(req.request.headers.get('Accept')).toBe('application/json');
    req.flush([]);
  });

  it('logs the latency of every successful response', () => {
    http.get(URL).subscribe();

    httpMock.expectOne(URL).flush([]);

    expect(logSpy).toHaveBeenCalledWith(expect.stringMatching(/^\[HTTP\] GET .*\/reports → 200 \(\d+ ms\)$/));
  });

  it('retries a failed GET two times, one second apart, and then propagates the error', () => {
    const errors: HttpErrorResponse[] = [];
    http.get(URL).subscribe({ error: (error: HttpErrorResponse) => errors.push(error) });

    failNextRequest(); // intento original
    vi.advanceTimersByTime(999);
    httpMock.expectNone(URL); // todavía no pasa el segundo de espera
    vi.advanceTimersByTime(1);
    failNextRequest(); // reintento 1
    vi.advanceTimersByTime(1000);
    failNextRequest(); // reintento 2
    vi.advanceTimersByTime(5000);

    httpMock.expectNone(URL); // no hay un tercer reintento
    expect(errors).toHaveLength(1);
    expect(errors[0].status).toBe(503);
  });

  it('recovers when a retry succeeds', () => {
    let body: unknown;
    http.get(URL).subscribe((data) => (body = data));

    failNextRequest();
    vi.advanceTimersByTime(1000);
    httpMock.expectOne(URL).flush([{ id: '1' }]);

    expect(body).toEqual([{ id: '1' }]);
  });

  it('never retries a POST, to avoid creating duplicated reports', () => {
    const errors: HttpErrorResponse[] = [];
    http.post(URL, { title: 'Bache' }).subscribe({ error: (error: HttpErrorResponse) => errors.push(error) });

    httpMock.expectOne(URL).flush(null, { status: 500, statusText: 'Internal Server Error' });
    vi.advanceTimersByTime(10000);

    httpMock.expectNone(URL);
    expect(errors).toHaveLength(1);
    expect(errors[0].status).toBe(500);
  });

  it('cancels a request that takes longer than 10 seconds with a TimeoutError', () => {
    const errors: unknown[] = [];
    http.post(URL, {}).subscribe({ error: (error: unknown) => errors.push(error) });
    const req = httpMock.expectOne(URL);

    vi.advanceTimersByTime(9999);
    expect(errors).toHaveLength(0);

    vi.advanceTimersByTime(1);
    expect(errors).toHaveLength(1);
    expect(errors[0]).toBeInstanceOf(TimeoutError);
    expect(req.cancelled).toBe(true);
  });
});
