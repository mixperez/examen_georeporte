import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';

import { GeoService } from './geo.service';

const NOMINATIM_URL = 'https://nominatim.openstreetmap.org/reverse';

describe('GeoService', () => {
  let service: GeoService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(GeoService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  // Pide una dirección y responde con el JSON simulado de Nominatim.
  function reverse(response: object): Promise<string> {
    const result = firstValueFrom(service.reverseGeocode(-33.4489, -70.6693));
    httpMock.expectOne((req) => req.url === NOMINATIM_URL).flush(response);
    return result;
  }

  it('calls the Nominatim reverse endpoint with the coordinates, format, zoom and language', () => {
    service.reverseGeocode(-33.4489, -70.6693).subscribe();

    const req = httpMock.expectOne((r) => r.url === NOMINATIM_URL);
    expect(req.request.method).toBe('GET');
    expect(req.request.urlWithParams).toContain('lat=-33.4489');
    expect(req.request.urlWithParams).toContain('lon=-70.6693');
    expect(req.request.urlWithParams).toContain('format=jsonv2');
    expect(req.request.urlWithParams).toContain('zoom=18');
    expect(req.request.urlWithParams).toContain('accept-language=es');
    req.flush({});
  });

  it('builds "street number, commune" from a complete response', async () => {
    const address = await reverse({
      address: { road: 'Avenida Libertador Bernardo O’Higgins', house_number: '1234', city: 'Santiago' },
    });

    expect(address).toBe('Avenida Libertador Bernardo O’Higgins 1234, Santiago');
  });

  it('uses the place name when there is no street', async () => {
    const address = await reverse({
      name: 'Condominio La Siembra',
      address: { residential: 'La Siembra', town: 'Colina' },
    });

    expect(address).toBe('Condominio La Siembra, Colina');
  });

  it('uses other place fields (square, residential area) when there is no street nor name', async () => {
    const address = await reverse({ address: { square: 'Plaza de Armas', city: 'Santiago' } });

    expect(address).toBe('Plaza de Armas, Santiago');
  });

  it('does not repeat the commune ("Santiago, Santiago")', async () => {
    const address = await reverse({ name: 'Santiago', address: { city: 'Santiago' } });

    expect(address).toBe('Santiago');
  });

  it('takes the most specific part of display_name when the address has no street nor place', async () => {
    const address = await reverse({
      display_name: 'Costanera Center, Avenida Andrés Bello, Providencia, Santiago, 7500000, Chile',
      address: { city: 'Santiago' },
    });

    expect(address).toBe('Costanera Center, Santiago');
  });

  it('uses display_name when the response has no address object', async () => {
    expect(await reverse({ display_name: 'Colina, Chacabuco, Región Metropolitana, Chile' })).toBe(
      'Colina, Chacabuco, Región Metropolitana, Chile',
    );
  });

  it('returns an empty address for an empty response', async () => {
    expect(await reverse({})).toBe('');
  });

  it('returns an empty address instead of failing when Nominatim responds with an error', async () => {
    const result = firstValueFrom(service.reverseGeocode(-33.4489, -70.6693));

    httpMock
      .expectOne((req) => req.url === NOMINATIM_URL)
      .flush(null, { status: 503, statusText: 'Service Unavailable' });

    expect(await result).toBe('');
  });

  it('returns an empty address when there is no connection', async () => {
    const result = firstValueFrom(service.reverseGeocode(-33.4489, -70.6693));

    httpMock.expectOne((req) => req.url === NOMINATIM_URL).error(new ProgressEvent('error'));

    expect(await result).toBe('');
  });
});
