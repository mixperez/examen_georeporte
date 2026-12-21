import { Component, computed, inject } from '@angular/core';
import { Router } from '@angular/router';
import {
  IonHeader, IonToolbar, IonTitle, IonContent, IonButtons, IonMenuButton, IonGrid, IonRow,
  IonCol, IonCard, IonCardContent, IonCardHeader, IonCardTitle, IonProgressBar, IonIcon,
  IonRefresher, IonRefresherContent, IonSpinner,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import { documentsOutline, alertCircleOutline, cloudUploadOutline, cloudOfflineOutline } from 'ionicons/icons';

import { ReportStoreService } from '../services/report-store.service';
import { SyncService } from '../services/sync.service';
import { ReportFilterService } from '../services/report-filter.service';
import {
  ReportCategory, ReportStatus, CATEGORY_LABELS, CATEGORY_ICONS,
  STATUS_LABELS, STATUS_COLORS,
} from '../models/report.model';

@Component({
  selector: 'app-resumen',
  templateUrl: 'resumen.page.html',
  styleUrls: ['resumen.page.scss'],
  imports: [
    IonHeader, IonToolbar, IonTitle, IonContent, IonButtons, IonMenuButton, IonGrid, IonRow,
    IonCol, IonCard, IonCardContent, IonCardHeader, IonCardTitle, IonProgressBar, IonIcon,
    IonRefresher, IonRefresherContent, IonSpinner,
  ],
})
export class ResumenPage {
  private store = inject(ReportStoreService);
  private filter = inject(ReportFilterService);
  private router = inject(Router);
  sync = inject(SyncService);

  // Datos del almacén compartido (los mismos de la lista y el mapa).
  reports = this.store.reports;
  loading = this.store.loading;
  fromCache = this.store.fromCache;

  // Totales generales.
  total = computed(() => this.reports().length);
  resolvedPercent = computed(() =>
    this.total() ? Math.round((this.reports().filter((r) => r.status === 'resuelto').length / this.total()) * 100) : 0
  );
  highPriority = computed(() => this.reports().filter((r) => r.priority === 'alta').length);

  // Conteo por estado: [{ status, label, color, count }]
  byStatus = computed(() =>
    (Object.keys(STATUS_LABELS) as ReportStatus[]).map((status) => ({
      status,
      label: STATUS_LABELS[status],
      color: STATUS_COLORS[status],
      count: this.reports().filter((r) => r.status === status).length,
    }))
  );

  // Conteo por categoría, ordenado de mayor a menor, con su porcentaje para la barra.
  byCategory = computed(() => {
    const total = this.total() || 1; // evita dividir por cero
    return (Object.keys(CATEGORY_LABELS) as ReportCategory[])
      .map((category) => {
        const count = this.reports().filter((r) => r.category === category).length;
        return {
          category,
          label: CATEGORY_LABELS[category],
          icon: CATEGORY_ICONS[category],
          count,
          ratio: count / total,
        };
      })
      .sort((a, b) => b.count - a.count);
  });

  constructor() {
    addIcons({ documentsOutline, alertCircleOutline, cloudUploadOutline, cloudOfflineOutline });
  }

  ionViewWillEnter() {
    this.store.load();
  }

  onRefresh(event: CustomEvent) {
    this.store.load(() => (event.target as HTMLIonRefresherElement).complete());
  }

  // Tocar una tarjeta de estado lleva a la lista ya filtrada por ese estado.
  goToStatus(status: ReportStatus) {
    this.filter.status.set(status);
    this.router.navigateByUrl('/tabs/reportes');
  }
}
