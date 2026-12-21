import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Subject } from 'rxjs';
import { vi } from 'vitest';

import type { Report } from '../models/report.model';
import { buildReport, flushPromises } from '../testing/report.fixtures';
import { OfflineStorageService } from './offline-storage.service';
import { ReportApiService } from './report-api.service';
import { ReportStoreService } from './report-store.service';
import { SyncService } from './sync.service';

describe('ReportStoreService (shared state between screens)', () => {
  const lastSync = signal(0);
  const storage = { getCache: vi.fn(), saveCache: vi.fn() };
  const api = { getAll: vi.fn() };
  let response: Subject<Report[]>;
  let store: ReportStoreService;

  const older = buildReport({ id: '1', createdAt: '2026-12-01T10:00:00.000Z' });
  const newer = buildReport({ id: '2', createdAt: '2026-12-10T10:00:00.000Z' });

  beforeEach(() => {
    vi.clearAllMocks();
    lastSync.set(0);
    response = new Subject<Report[]>();
    api.getAll.mockReturnValue(response);
    storage.getCache.mockResolvedValue([]);
    storage.saveCache.mockResolvedValue(undefined);

    TestBed.configureTestingModule({
      providers: [
        { provide: ReportApiService, useValue: api },
        { provide: OfflineStorageService, useValue: storage },
        { provide: SyncService, useValue: { lastSync } },
      ],
    });
    store = TestBed.inject(ReportStoreService);
  });

  it('shows the cached reports first and then replaces them with fresh data, newest first', async () => {
    storage.getCache.mockResolvedValue([older]);

    store.load();
    await flushPromises();
    expect(store.reports()).toEqual([older]);
    expect(store.fromCache()).toBe(true);
    expect(store.loading()).toBe(false);

    response.next([older, newer]);

    expect(store.reports().map((r) => r.id)).toEqual(['2', '1']);
    expect(store.fromCache()).toBe(false);
    expect(storage.saveCache).toHaveBeenCalledWith(store.reports());
  });

  it('keeps the cached data and flags it when the API fails', async () => {
    storage.getCache.mockResolvedValue([older]);
    const onFinish = vi.fn();

    store.load(onFinish);
    await flushPromises();
    response.error(new Error('Sin conexión con el servidor.'));

    expect(store.reports()).toEqual([older]);
    expect(store.fromCache()).toBe(true);
    expect(store.errorMessage()).toBe('');
    expect(onFinish).toHaveBeenCalledTimes(1);
  });

  it('shows the error message when the API fails and there is no cache', async () => {
    store.load();
    await flushPromises();
    response.error(new Error('Sin conexión con el servidor.'));

    expect(store.reports()).toEqual([]);
    expect(store.errorMessage()).toBe('Sin conexión con el servidor.');
    expect(store.loading()).toBe(false);
  });

  it('does not read the cache again when reports are already loaded', async () => {
    store.load();
    await flushPromises();
    response.next([older]);
    storage.getCache.mockClear();

    store.load();
    await flushPromises();

    expect(storage.getCache).not.toHaveBeenCalled();
  });

  it('updates one report for every screen and saves the cache (status change)', async () => {
    store.load();
    await flushPromises();
    response.next([older, newer]);

    store.replace({ ...older, status: 'resuelto' });

    expect(store.reports().find((r) => r.id === '1')?.status).toBe('resuelto');
    expect(store.reports()).toHaveLength(2);
    expect(storage.saveCache).toHaveBeenLastCalledWith(store.reports());
  });

  it('removes a deleted report for every screen and saves the cache', async () => {
    store.load();
    await flushPromises();
    response.next([older, newer]);

    store.remove('2');

    expect(store.reports().map((r) => r.id)).toEqual(['1']);
    expect(storage.saveCache).toHaveBeenLastCalledWith([older]);
  });

  it('reloads the list after the offline queue has been synchronized', () => {
    const load = vi.spyOn(store, 'load').mockResolvedValue(undefined);

    TestBed.tick();
    expect(load).not.toHaveBeenCalled(); // lastSync = 0: todavía no hubo sincronización

    lastSync.set(Date.now());
    TestBed.tick();

    expect(load).toHaveBeenCalledTimes(1);
  });
});
