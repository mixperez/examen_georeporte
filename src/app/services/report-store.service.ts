import { Injectable, effect, inject, signal, untracked } from '@angular/core';

import { Report } from '../models/report.model';
import { ReportApiService } from './report-api.service';
import { OfflineStorageService } from './offline-storage.service';
import { SyncService } from './sync.service';

// "Almacén" de reportes compartido por toda la app (patrón Store / fuente única de verdad).
// Reportes, Mapa y Resumen leen de aquí: si cambias un estado en el mapa,
// la lista y el resumen se enteran solos, sin volver a pedirle todo a la API.
@Injectable({ providedIn: 'root' })
export class ReportStoreService {
  private api = inject(ReportApiService);
  private storage = inject(OfflineStorageService);
  private sync = inject(SyncService);

  reports = signal<Report[]>([]);
  loading = signal(true);
  fromCache = signal(false);    // true = datos guardados, no recién traídos
  errorMessage = signal('');

  constructor() {
    // Cuando la cola offline se sincroniza (volvió internet), recargamos.
    effect(() => {
      if (this.sync.lastSync() > 0) untracked(() => this.load());
    });
  }

  // Offline-first: 1) mostramos la caché al instante, 2) pedimos datos frescos a la API.
  async load(onFinish?: () => void) {
    this.errorMessage.set('');

    if (this.reports().length === 0) {
      const cached = await this.storage.getCache();
      if (cached.length > 0) {
        this.reports.set(cached);
        this.fromCache.set(true);
        this.loading.set(false);
      }
    }

    this.api.getAll().subscribe({
      next: (data) => {
        const sorted = data.sort((a, b) => b.createdAt.localeCompare(a.createdAt)); // más nuevos primero
        this.reports.set(sorted);
        this.storage.saveCache(sorted);
        this.fromCache.set(false);
        this.loading.set(false);
        onFinish?.();
      },
      error: (err: Error) => {
        if (this.reports().length > 0) this.fromCache.set(true);
        else this.errorMessage.set(err.message);
        this.loading.set(false);
        onFinish?.();
      },
    });
  }

  // Actualiza un reporte en memoria y en la caché (por ejemplo, tras cambiar su estado).
  replace(updated: Report) {
    this.reports.update((list) => list.map((r) => (r.id === updated.id ? { ...r, ...updated } : r)));
    this.storage.saveCache(this.reports());
  }

  // Quita un reporte eliminado.
  remove(id: string) {
    this.reports.update((list) => list.filter((r) => r.id !== id));
    this.storage.saveCache(this.reports());
  }
}
