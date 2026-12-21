import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';

import { buildPendingReport, buildReport } from '../testing/report.fixtures';
import { OfflineStorageService } from './offline-storage.service';

// Simulamos @capacitor/preferences con un Map en memoria: las pruebas no
// dependen del almacenamiento real del navegador ni del dispositivo.
const storage = vi.hoisted(() => new Map<string, string>());

vi.mock('@capacitor/preferences', () => ({
  Preferences: {
    get: vi.fn(async ({ key }: { key: string }) => ({ value: storage.get(key) ?? null })),
    set: vi.fn(async ({ key, value }: { key: string; value: string }) => {
      storage.set(key, value);
    }),
  },
}));

describe('OfflineStorageService', () => {
  let service: OfflineStorageService;

  beforeEach(() => {
    storage.clear();
    service = TestBed.inject(OfflineStorageService);
  });

  describe('cache of reports', () => {
    it('returns an empty list when nothing has been cached yet', async () => {
      expect(await service.getCache()).toEqual([]);
    });

    it('saves and reads back the last list of reports', async () => {
      const reports = [buildReport({ id: '1' }), buildReport({ id: '2', status: 'resuelto' })];

      await service.saveCache(reports);

      expect(await service.getCache()).toEqual(reports);
    });

    it('records the date of the cache, shown in the side menu', async () => {
      await service.saveCache([buildReport()]);

      expect(service.cachedAt()).toEqual(expect.stringMatching(/^\d{4}-\d{2}-\d{2}T/));
      expect(storage.get('reports_cache_at')).toBe(service.cachedAt());
    });

    it('restores the cache date when the app starts again', async () => {
      storage.set('reports_cache_at', '2026-12-18T23:40:00.000Z');
      TestBed.resetTestingModule();

      const restarted = TestBed.inject(OfflineStorageService);

      await vi.waitFor(() => expect(restarted.cachedAt()).toBe('2026-12-18T23:40:00.000Z'));
    });

    it('falls back to an empty list when the stored JSON is corrupted', async () => {
      storage.set('reports_cache', '{not valid json');

      expect(await service.getCache()).toEqual([]);
    });
  });

  describe('queue of reports pending synchronization', () => {
    it('returns an empty queue when nothing is pending', async () => {
      expect(await service.getQueue()).toEqual([]);
    });

    it('saves and reads back the pending reports', async () => {
      const queue = [buildPendingReport({ tempId: 'local-1' }), buildPendingReport({ tempId: 'local-2' })];

      await service.saveQueue(queue);

      expect(await service.getQueue()).toEqual(queue);
    });

    it('removes synchronized reports when the shorter queue is saved', async () => {
      const first = buildPendingReport({ tempId: 'local-1' });
      const second = buildPendingReport({ tempId: 'local-2' });
      await service.saveQueue([first, second]);

      await service.saveQueue([second]); // "first" ya se envió

      expect(await service.getQueue()).toEqual([second]);
    });

    it('keeps the cache and the queue in separate keys', async () => {
      await service.saveCache([buildReport({ id: '1' })]);
      await service.saveQueue([buildPendingReport()]);

      expect(await service.getCache()).toHaveLength(1);
      expect(await service.getQueue()).toHaveLength(1);
      expect([...storage.keys()]).toEqual(expect.arrayContaining(['reports_cache', 'reports_queue']));
    });
  });
});
