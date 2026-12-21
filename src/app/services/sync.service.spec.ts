import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Subject, of, throwError } from 'rxjs';
import { vi } from 'vitest';

import type { PendingReport, Report } from '../models/report.model';
import { buildNewReport, buildPendingReport, buildReport, flushPromises } from '../testing/report.fixtures';
import { GeoService } from './geo.service';
import { NetworkService } from './network.service';
import { OfflineStorageService } from './offline-storage.service';
import { ReportApiService } from './report-api.service';
import { SyncService } from './sync.service';

describe('SyncService', () => {
  const online = signal(false);
  const storage = { getQueue: vi.fn(), saveQueue: vi.fn() };
  const api = { create: vi.fn() };
  const geo = { reverseGeocode: vi.fn() };

  const first = buildPendingReport({ tempId: 'local-1', title: 'Bache en la esquina' });
  const second = buildPendingReport({ tempId: 'local-2', title: 'Luminaria apagada' });

  // Crea el servicio con una cola guardada y un estado de red inicial.
  async function setup(queue: PendingReport[], isOnline: boolean): Promise<SyncService> {
    online.set(isOnline);
    storage.getQueue.mockResolvedValue(queue);
    const service = TestBed.inject(SyncService);
    await flushPromises(); // se carga la cola guardada
    return service;
  }

  beforeEach(() => {
    vi.clearAllMocks();
    storage.saveQueue.mockResolvedValue(undefined);
    api.create.mockReturnValue(of(buildReport()));

    TestBed.configureTestingModule({
      providers: [
        { provide: NetworkService, useValue: { online } },
        { provide: OfflineStorageService, useValue: storage },
        { provide: ReportApiService, useValue: api },
        { provide: GeoService, useValue: geo },
      ],
    });
  });

  it('loads the saved queue when the app starts', async () => {
    const service = await setup([first, second], false);

    expect(service.pending()).toEqual([first, second]);
  });

  it('does not try to synchronize while there is no connection', async () => {
    const service = await setup([first], false);

    TestBed.tick(); // ejecuta los effects
    await flushPromises();

    expect(api.create).not.toHaveBeenCalled();
    expect(service.pending()).toEqual([first]);
  });

  it('synchronizes automatically when the connection comes back', async () => {
    const service = await setup([first, second], false);

    online.set(true);
    TestBed.tick();
    await flushPromises();

    expect(api.create).toHaveBeenCalledTimes(2);
    expect(service.pending()).toEqual([]);
    expect(storage.saveQueue).toHaveBeenLastCalledWith([]);
    expect(service.lastSync()).toBeGreaterThan(0); // avisa a la lista que recargue
  });

  it('removes the temporary id before sending each report', async () => {
    const service = await setup([first], false);

    await service.syncPending();

    const sent = api.create.mock.calls[0][0];
    expect(sent).not.toHaveProperty('tempId');
    expect(sent).toEqual(expect.objectContaining({ title: 'Bache en la esquina' }));
  });

  it('handles an empty queue without calling the API', async () => {
    const service = await setup([], false);

    expect(await service.syncPending()).toBe(0);
    expect(api.create).not.toHaveBeenCalled();
    expect(service.lastSync()).toBe(0);
  });

  it('keeps the reports that could not be sent (partial error)', async () => {
    const service = await setup([first, second], false);
    api.create
      .mockReturnValueOnce(throwError(() => new Error('El servidor tuvo un problema, intenta más tarde.')))
      .mockReturnValueOnce(of(buildReport()));

    const sent = await service.syncPending();

    expect(sent).toBe(1);
    expect(service.pending()).toEqual([first]);
    expect(storage.saveQueue).toHaveBeenLastCalledWith([first]);
    expect(service.syncing()).toBe(false);
  });

  it('keeps the whole queue and does not notify the list when every report fails', async () => {
    const service = await setup([first, second], false);
    api.create.mockReturnValue(throwError(() => new Error('Sin conexión con el servidor.')));

    expect(await service.syncPending()).toBe(0);
    expect(service.pending()).toEqual([first, second]);
    expect(service.lastSync()).toBe(0);
  });

  it('ignores a second synchronization while one is running, so no report is sent twice', async () => {
    const service = await setup([first], false);
    const response = new Subject<Report>();
    api.create.mockReturnValue(response);

    const running = service.syncPending();
    const concurrent = await service.syncPending();

    expect(concurrent).toBe(0);
    expect(api.create).toHaveBeenCalledTimes(1);

    response.next(buildReport());
    response.complete();
    expect(await running).toBe(1);
    expect(api.create).toHaveBeenCalledTimes(1);
  });

  it('looks up the missing address before sending a report created offline', async () => {
    const noAddress = buildPendingReport({ tempId: 'local-3', address: '', lat: -33.4372, lng: -70.6506 });
    const service = await setup([noAddress], false);
    geo.reverseGeocode.mockReturnValue(of('Plaza de Armas, Santiago'));

    await service.syncPending();

    expect(geo.reverseGeocode).toHaveBeenCalledWith(-33.4372, -70.6506);
    expect(api.create).toHaveBeenCalledWith(expect.objectContaining({ address: 'Plaza de Armas, Santiago' }));
  });

  it('adds a report to the persistent queue with a temporary id', async () => {
    const service = await setup([], false);
    await service.queueReport(buildNewReport({ title: 'Bache en la esquina' }));

    expect(service.pending()).toHaveLength(1);
    expect(service.pending()[0].tempId).toMatch(/^local-\d+$/);
    expect(storage.saveQueue).toHaveBeenCalledWith(service.pending());
  });

  it('manual synchronization always asks the list to reload, even with nothing pending', async () => {
    const service = await setup([], false);

    expect(await service.syncNow()).toBe(0);
    expect(service.lastSync()).toBeGreaterThan(0);
  });
});
