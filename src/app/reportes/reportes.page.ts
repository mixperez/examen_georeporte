import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  IonHeader, IonToolbar, IonTitle, IonContent, IonSearchbar, IonLabel, IonList, IonItem,
  IonItemSliding, IonItemOptions, IonItemOption, IonIcon, IonRefresher, IonRefresherContent,
  IonSkeletonText, IonButton, IonFab, IonFabButton, IonChip, IonButtons, IonMenuButton,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  add, cloudOfflineOutline, documentTextOutline, checkmarkCircleOutline, arrowForward,
} from 'ionicons/icons';

import { NetworkService } from '../services/network.service';
import { SyncService } from '../services/sync.service';
import { ReportFilterService } from '../services/report-filter.service';
import { ReportStoreService } from '../services/report-store.service';
import { StatusActionsService } from '../services/status-actions.service';
import { RoleService } from '../services/role.service';
import {
  Report, StatusFilter, CATEGORY_ICONS, STATUS_LABELS, STATUS_COLORS, STATUS_ICONS,
  FILTER_OPTIONS, countByStatus, hasPhoto, nextStatus,
} from '../models/report.model';
import { greeting, timeAgo } from '../utils/time-ago';

@Component({
  selector: 'app-reportes',
  templateUrl: 'reportes.page.html',
  styleUrls: ['reportes.page.scss'],
  imports: [
    RouterLink, IonHeader, IonToolbar, IonTitle, IonContent, IonSearchbar, IonLabel, IonList,
    IonItem, IonItemSliding, IonItemOptions, IonItemOption, IonIcon, IonRefresher,
    IonRefresherContent, IonSkeletonText, IonButton, IonFab, IonFabButton, IonChip, IonButtons,
    IonMenuButton,
  ],
})
export class ReportesPage {
  private store = inject(ReportStoreService);
  private statusActions = inject(StatusActionsService);
  network = inject(NetworkService);
  roles = inject(RoleService); // el vecino no ve las acciones de gestión
  sync = inject(SyncService);

  // Los datos vienen del almacén compartido (la misma lista que ven el mapa y el resumen).
  reports = this.store.reports;
  loading = this.store.loading;
  fromCache = this.store.fromCache;
  errorMessage = this.store.errorMessage;

  searchText = signal('');
  statusFilter = inject(ReportFilterService).status; // compartido con el mapa

  hello = greeting();
  counts = computed(() => countByStatus(this.reports()));

  filteredReports = computed(() => {
    const text = this.searchText().toLowerCase().trim();
    const status = this.statusFilter();
    return this.reports().filter((r) => {
      const matchesStatus = status === 'todos' || r.status === status;
      const matchesText =
        !text || r.title.toLowerCase().includes(text) || (r.address ?? '').toLowerCase().includes(text);
      return matchesStatus && matchesText;
    });
  });

  filterOptions = FILTER_OPTIONS;
  categoryIcons = CATEGORY_ICONS;
  statusLabels = STATUS_LABELS;
  statusColors = STATUS_COLORS;
  statusIcons = STATUS_ICONS;
  timeAgo = timeAgo;
  nextStatus = nextStatus;
  hasPhoto = hasPhoto;
  skeletons = [1, 2, 3];

  constructor() {
    addIcons({ add, cloudOfflineOutline, documentTextOutline, checkmarkCircleOutline, arrowForward });
  }

  // Ciclo de vida de Ionic: cada vez que se entra a la pestaña.
  ionViewWillEnter() {
    this.store.load();
  }

  onRefresh(event: CustomEvent) {
    this.store.load(() => (event.target as HTMLIonRefresherElement).complete());
  }

  retry() {
    this.loading.set(true);
    this.store.load();
  }

  onSearch(event: CustomEvent) {
    this.searchText.set(event.detail.value ?? '');
  }

  setFilter(status: StatusFilter) {
    this.statusFilter.set(status);
  }

  clearFilters() {
    this.searchText.set('');
    this.statusFilter.set('todos');
  }

  // Botón visible "Cambiar estado" (el servicio actualiza el almacén solo).
  changeStatus(r: Report) {
    this.statusActions.changeStatus(r);
  }

  // Atajo: deslizar la tarjeta avanza al siguiente estado.
  async advance(r: Report, sliding: IonItemSliding) {
    await sliding.close();
    const next = nextStatus(r.status);
    if (next) this.statusActions.applyStatus(r, next);
  }
}
