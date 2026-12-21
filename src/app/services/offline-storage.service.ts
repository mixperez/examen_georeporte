import { Injectable, signal } from '@angular/core';
import { Preferences } from '@capacitor/preferences';

import { PendingReport, Report } from '../models/report.model';

// Guarda datos en el propio dispositivo con @capacitor/preferences
// (en el celular es almacenamiento nativo; en el navegador usa localStorage).
// Lo usamos para dos cosas:
//  1) CACHÉ: la última lista de reportes, para mostrarla al instante al abrir la app.
//  2) COLA: los reportes creados sin conexión, para enviarlos después.
@Injectable({ providedIn: 'root' })
export class OfflineStorageService {
  private CACHE_KEY = 'reports_cache';
  private QUEUE_KEY = 'reports_queue';
  private CACHE_AT_KEY = 'reports_cache_at';

  // Fecha de la última vez que se guardó la caché (se muestra en el menú).
  cachedAt = signal<string | null>(null);

  constructor() {
    Preferences.get({ key: this.CACHE_AT_KEY }).then(({ value }) => this.cachedAt.set(value));
  }

  // ---------- Caché ----------
  async saveCache(reports: Report[]): Promise<void> {
    await Preferences.set({ key: this.CACHE_KEY, value: JSON.stringify(reports) });
    const now = new Date().toISOString();
    await Preferences.set({ key: this.CACHE_AT_KEY, value: now });
    this.cachedAt.set(now);
  }

  async getCache(): Promise<Report[]> {
    return this.read<Report[]>(this.CACHE_KEY, []);
  }

  // ---------- Cola de pendientes ----------
  async getQueue(): Promise<PendingReport[]> {
    return this.read<PendingReport[]>(this.QUEUE_KEY, []);
  }

  async saveQueue(queue: PendingReport[]): Promise<void> {
    await Preferences.set({ key: this.QUEUE_KEY, value: JSON.stringify(queue) });
  }

  // Lee y convierte el JSON guardado. Si no hay nada o está dañado, devuelve el valor por defecto.
  private async read<T>(key: string, fallback: T): Promise<T> {
    const { value } = await Preferences.get({ key });
    if (!value) return fallback;
    try {
      return JSON.parse(value) as T;
    } catch {
      return fallback;
    }
  }
}
