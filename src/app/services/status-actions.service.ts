import { Injectable, inject } from '@angular/core';
import { ActionSheetController } from '@ionic/angular';
import { firstValueFrom } from 'rxjs';

import { ReportApiService } from './report-api.service';
import { PeripheralsService } from './peripherals.service';
import { ReportStoreService } from './report-store.service';
import { ToastService } from './toast.service';
import { RoleService } from './role.service';
import { Report, ReportStatus, STATUS_FLOW, STATUS_HINTS, STATUS_LABELS, STATUS_ICONS } from '../models/report.model';

// ÚNICO lugar donde se cambia el estado de un reporte (lista, mapa y detalle lo usan).
@Injectable({ providedIn: 'root' })
export class StatusActionsService {
  private actionSheetCtrl = inject(ActionSheetController);
  private api = inject(ReportApiService);
  private peripherals = inject(PeripheralsService);
  private store = inject(ReportStoreService);
  private toast = inject(ToastService);
  private roles = inject(RoleService);

  // Abre una hoja con los 3 estados explicados y aplica el elegido.
  // Devuelve el reporte actualizado, o null si se canceló o falló.
  async changeStatus(report: Report): Promise<Report | null> {
    const chosen = await this.askStatus(report);
    if (!chosen || chosen === report.status) return null;
    return this.applyStatus(report, chosen);
  }

  private async askStatus(report: Report): Promise<ReportStatus | null> {
    const sheet = await this.actionSheetCtrl.create({
      header: 'Cambiar estado',
      subHeader: report.title,
      buttons: [
        ...STATUS_FLOW.map((status) => ({
          text: status === report.status
            ? `${STATUS_LABELS[status]} (actual)`
            : `${STATUS_LABELS[status]} · ${STATUS_HINTS[status]}`,
          icon: STATUS_ICONS[status],
          cssClass: status === report.status ? 'current-status' : '',
          data: status,
        })),
        { text: 'Cancelar', role: 'cancel' },
      ],
    });
    await sheet.present();
    const { data, role } = await sheet.onDidDismiss();
    return role === 'cancel' ? null : (data as ReportStatus) ?? null;
  }

  // PUT a la API, actualiza el almacén compartido, vibra y avisa.
  async applyStatus(report: Report, status: ReportStatus): Promise<Report | null> {
    // Aunque los botones se ocultan, verificamos el rol también aquí.
    if (!this.roles.isInspector()) {
      this.toast.show('Solo un inspector puede cambiar el estado.', 'warning');
      return null;
    }
    try {
      const updated = await firstValueFrom(this.api.update(report.id, { status }));
      this.store.replace(updated);
      this.peripherals.vibrate();
      this.toast.show(
        status === 'resuelto'
          ? '¡Problema resuelto! Gracias por cuidar tu barrio.'
          : `"${report.title}" ahora está ${STATUS_LABELS[status].toLowerCase()}.`
      );
      return updated;
    } catch (err: any) {
      this.toast.show(err?.message ?? 'No se pudo cambiar el estado.', 'danger');
      return null;
    }
  }
}
