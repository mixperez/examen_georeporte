import { Component, inject, input, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { Router } from '@angular/router';
import {
  IonHeader, IonToolbar, IonTitle, IonContent, IonButtons, IonBackButton, IonButton,
  IonIcon, IonSpinner, AlertController,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  trashOutline, locationOutline, calendarOutline, imageOutline, flagOutline, cloudOfflineOutline,
  arrowForward, refreshOutline, checkmark, lockClosedOutline,
} from 'ionicons/icons';

import { ReportApiService } from '../services/report-api.service';
import { ReportStoreService } from '../services/report-store.service';
import { StatusActionsService } from '../services/status-actions.service';
import { ToastService } from '../services/toast.service';
import { RoleService } from '../services/role.service';
import {
  Report, ReportStatus, CATEGORY_LABELS, CATEGORY_ICONS, PRIORITY_LABELS,
  STATUS_LABELS, STATUS_COLORS, STATUS_ICONS, STATUS_FLOW, nextStatus, hasPhoto,
} from '../models/report.model';
import { timeAgo } from '../utils/time-ago';

@Component({
  selector: 'app-reporte-detalle',
  templateUrl: 'reporte-detalle.page.html',
  styleUrls: ['reporte-detalle.page.scss'],
  imports: [
    DatePipe, IonHeader, IonToolbar, IonTitle, IonContent, IonButtons, IonBackButton,
    IonButton, IonIcon, IonSpinner,
  ],
})
export class ReporteDetallePage {
  private api = inject(ReportApiService);
  private store = inject(ReportStoreService);
  roles = inject(RoleService); // el vecino solo ve el estado; el inspector lo gestiona
  private statusActions = inject(StatusActionsService);
  private toast = inject(ToastService);
  private alertCtrl = inject(AlertController);
  private router = inject(Router);

  // El :id de la URL llega aquí solo (gracias a withComponentInputBinding en main.ts).
  id = input.required<string>();

  report = signal<Report | null>(null);
  loading = signal(true);
  errorMessage = signal('');
  updating = signal(false);

  categoryLabels = CATEGORY_LABELS;
  categoryIcons = CATEGORY_ICONS;
  priorityLabels = PRIORITY_LABELS;
  statusLabels = STATUS_LABELS;
  statusColors = STATUS_COLORS;
  statusIcons = STATUS_ICONS;
  statusFlow = STATUS_FLOW;
  nextStatus = nextStatus;
  timeAgo = timeAgo;

  // Textos del botón principal según el estado actual (qué es lo siguiente que hay que hacer).
  nextActionLabel: Record<ReportStatus, string> = {
    pendiente: 'Comenzar revisión',
    revision: 'Marcar como resuelto',
    resuelto: '',
  };

  // Para dibujar la línea de tiempo: ¿este paso ya se completó?
  isDone(step: ReportStatus, current: ReportStatus): boolean {
    return STATUS_FLOW.indexOf(step) <= STATUS_FLOW.indexOf(current);
  }

  constructor() {
    addIcons({
      trashOutline, locationOutline, calendarOutline, imageOutline, flagOutline, cloudOfflineOutline,
      arrowForward, refreshOutline, checkmark, lockClosedOutline,
    });
  }

  ionViewWillEnter() {
    this.loadReport();
  }

  loadReport() {
    this.loading.set(true);
    this.errorMessage.set('');
    this.api.getById(this.id()).subscribe({
      next: (r) => {
        this.report.set(r);
        this.loading.set(false);
      },
      error: (err: Error) => {
        this.errorMessage.set(err.message);
        this.loading.set(false);
      },
    });
  }

  hasPhoto = hasPhoto;

  // PUT: cambia el estado usando el mismo servicio que la lista y el mapa.
  async setStatus(newStatus: ReportStatus) {
    const current = this.report();
    if (!current || newStatus === current.status || this.updating()) return;

    this.updating.set(true);
    const updated = await this.statusActions.applyStatus(current, newStatus);
    if (updated) this.report.set(updated);
    this.updating.set(false);
  }

  // Botón principal: avanza al siguiente paso del ciclo.
  advance() {
    const current = this.report();
    const next = current ? nextStatus(current.status) : null;
    if (next) this.setStatus(next);
  }

  // DELETE: antes de borrar, pedimos confirmación con un ion-alert.
  async confirmDelete() {
    const alert = await this.alertCtrl.create({
      header: '¿Eliminar reporte?',
      message: 'Esta acción no se puede deshacer.',
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        { text: 'Eliminar', role: 'destructive', handler: () => this.deleteReport() },
      ],
    });
    await alert.present();
  }

  private deleteReport() {
    const current = this.report();
    if (!current) return;

    this.api.delete(current.id).subscribe({
      next: () => {
        this.store.remove(current.id); // la lista, el mapa y el resumen se enteran solos
        this.toast.show('Reporte eliminado.');
        this.router.navigateByUrl('/tabs/reportes');
      },
      error: (err: Error) => this.toast.show(err.message, 'danger'),
    });
  }

}
