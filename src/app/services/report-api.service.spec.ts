import { HttpClient, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { TimeoutError, firstValueFrom, throwError } from 'rxjs';

import { environment } from '../../environments/environment';
import { buildNewReport, buildReport } from '../testing/report.fixtures';
import { ReportApiService } from './report-api.service';

const API_URL = `${environment.apiUrl}/reports`;

describe('ReportApiService', () => {
  let service: ReportApiService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(ReportApiService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify()); // ninguna petición real ni pendiente

  describe('CRUD against MockAPI', () => {
    it('GET /reports returns the list and converts lat/lng to numbers', async () => {
      const result = firstValueFrom(service.getAll());

      const req = httpMock.expectOne(API_URL);
      expect(req.request.method).toBe('GET');
      req.flush([{ ...buildReport(), lat: '-33.4489', lng: '-70.6693' }]);

      const [report] = await result;
      expect(report.lat).toBe(-33.4489);
      expect(report.lng).toBe(-70.6693);
    });

    it('GET /reports/:id returns one report', async () => {
      const result = firstValueFrom(service.getById('7'));

      const req = httpMock.expectOne(`${API_URL}/7`);
      expect(req.request.method).toBe('GET');
      req.flush(buildReport({ id: '7', title: 'Luminaria apagada' }));

      expect(await result).toEqual(expect.objectContaining({ id: '7', title: 'Luminaria apagada' }));
    });

    it('POST /reports sends the new report in the body', async () => {
      const newReport = buildNewReport({ title: 'Microbasural en la esquina' });
      const result = firstValueFrom(service.create(newReport));

      const req = httpMock.expectOne(API_URL);
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual(newReport);
      req.flush({ ...newReport, id: '12' }, { status: 201, statusText: 'Created' });

      expect((await result).id).toBe('12');
    });

    it('PUT /reports/:id sends only the changed status', async () => {
      const result = firstValueFrom(service.update('3', { status: 'revision' }));

      const req = httpMock.expectOne(`${API_URL}/3`);
      expect(req.request.method).toBe('PUT');
      expect(req.request.body).toEqual({ status: 'revision' });
      req.flush(buildReport({ id: '3', status: 'revision' }));

      expect((await result).status).toBe('revision');
    });

    it('DELETE /reports/:id removes a report', async () => {
      const result = firstValueFrom(service.delete('3'));

      const req = httpMock.expectOne(`${API_URL}/3`);
      expect(req.request.method).toBe('DELETE');
      req.flush(buildReport({ id: '3' }));

      expect((await result).id).toBe('3');
    });
  });

  describe('error handling', () => {
    it.each([
      [400, 'Bad Request', 'La solicitud no es válida.'],
      [404, 'Not Found', 'El reporte no existe.'],
      [500, 'Internal Server Error', 'El servidor tuvo un problema, intenta más tarde.'],
    ])('translates HTTP %i into a readable message', async (status, statusText, message) => {
      const result = firstValueFrom(service.getById('99'));

      httpMock.expectOne(`${API_URL}/99`).flush(null, { status, statusText });

      await expect(result).rejects.toThrow(message);
    });

    it('reports a connection error (status 0) when the device cannot reach the server', async () => {
      const result = firstValueFrom(service.getAll());

      httpMock.expectOne(API_URL).error(new ProgressEvent('error'));

      await expect(result).rejects.toThrow('Sin conexión con el servidor.');
    });

    it('also translates errors of create, update and delete', async () => {
      const created = firstValueFrom(service.create(buildNewReport()));
      httpMock.expectOne(API_URL).flush(null, { status: 503, statusText: 'Service Unavailable' });
      await expect(created).rejects.toThrow('El servidor tuvo un problema, intenta más tarde.');

      const updated = firstValueFrom(service.update('3', { status: 'resuelto' }));
      httpMock.expectOne(`${API_URL}/3`).flush(null, { status: 404, statusText: 'Not Found' });
      await expect(updated).rejects.toThrow('El reporte no existe.');

      const deleted = firstValueFrom(service.delete('3'));
      httpMock.expectOne(`${API_URL}/3`).error(new ProgressEvent('error'));
      await expect(deleted).rejects.toThrow('Sin conexión con el servidor.');
    });
  });
});

describe('ReportApiService with a timed-out request', () => {
  it('translates the interceptor TimeoutError into a readable message', async () => {
    // El TimeoutError lo produce el interceptor HTTP (ver http.interceptor.spec.ts).
    const http = { post: () => throwError(() => new TimeoutError()) };
    TestBed.configureTestingModule({ providers: [{ provide: HttpClient, useValue: http }] });
    const service = TestBed.inject(ReportApiService);

    await expect(firstValueFrom(service.create(buildNewReport()))).rejects.toThrow(
      'El servidor tardó demasiado en responder.',
    );
  });
});
