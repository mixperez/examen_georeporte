import { Injectable, effect, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { NewReport, PendingReport } from '../models/report.model';
import { NetworkService } from './network.service';
import { OfflineStorageService } from './offline-storage.service';
import { ReportApiService } from './report-api.service';
import { GeoService } from './geo.service';

// Servicio "offline-first": maneja la cola de reportes creados sin internet
// y los envía automáticamente a MockAPI cuando vuelve la conexión.
@Injectable({ providedIn: 'root' })
export class SyncService {
  private network = inject(NetworkService);
  private storage = inject(OfflineStorageService);
  private api = inject(ReportApiService);
  private geo = inject(GeoService);

  pending = signal<PendingReport[]>([]); // reportes esperando envío
  syncing = signal(false);
  lastSync = signal(0);                  // cambia cada vez que se sincroniza algo

  constructor() {
    // Al iniciar, cargamos la cola guardada (por si la app se cerró sin internet).
    this.storage.getQueue().then((queue) => this.pending.set(queue));

    // effect = "cada vez que cambie online(), ejecuta esto".
    // Cuando vuelve internet, sincronizamos solos.
    effect(() => {
      if (this.network.online()) {
        this.syncPending();
      }
    });
  }

  // Agrega un reporte a la cola local.
  async queueReport(report: NewReport): Promise<void> {
    const pendingReport: PendingReport = { ...report, tempId: `local-${Date.now()}` };
    const queue = [...this.pending(), pendingReport];
    this.pending.set(queue);
    await this.storage.saveQueue(queue);
  }

  // Envía uno por uno los reportes pendientes. Los que fallan se quedan en la cola.
  async syncPending(): Promise<number> {
    if (this.syncing() || this.pending().length === 0) return 0;

    this.syncing.set(true);
    let sent = 0;
    const stillPending: PendingReport[] = [];

    for (const item of this.pending()) {
      const { tempId, ...report } = item; // quitamos el id temporal antes de enviar
      try {
        // Si se creó sin internet, no tenía dirección: la buscamos ahora que hay conexión.
        if (!report.address && (report.lat || report.lng)) {
          report.address = await firstValueFrom(this.geo.reverseGeocode(report.lat, report.lng));
        }
        await firstValueFrom(this.api.create(report));
        sent++;
      } catch {
        stillPending.push(item);
      }
    }

    this.pending.set(stillPending);
    await this.storage.saveQueue(stillPending);
    this.syncing.set(false);

    if (sent > 0) this.lastSync.set(Date.now()); // avisa a la lista que recargue
    return sent;
  }

  // Sincronización manual (botón del menú): envía pendientes y pide recargar la lista.
  async syncNow(): Promise<number> {
    const sent = await this.syncPending();
    this.lastSync.set(Date.now());
    return sent;
  }
}
