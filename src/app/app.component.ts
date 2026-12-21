import { Component, inject } from '@angular/core';
import { DatePipe } from '@angular/common';
import {
  IonApp, IonRouterOutlet, IonMenu, IonHeader, IonToolbar, IonTitle, IonContent, IonList,
  IonListHeader, IonItem, IonIcon, IonLabel, IonNote, IonButton, IonSpinner,
  MenuController,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  listOutline, timeOutline, searchOutline, checkmarkCircleOutline, syncOutline,
  wifiOutline, cloudOfflineOutline, cloudUploadOutline, saveOutline, informationCircleOutline,
  constructOutline, bulbOutline, trashBinOutline, trailSignOutline, waterOutline,
  eyeOutline, checkmarkDoneOutline, flame, navigate, sparkles, ellipse,
  peopleOutline, shieldCheckmarkOutline,
} from 'ionicons/icons';

import { NetworkService } from './services/network.service';
import { OfflineStorageService } from './services/offline-storage.service';
import { SyncService } from './services/sync.service';
import { ToastService } from './services/toast.service';
import { Role, RoleService } from './services/role.service';

@Component({
  selector: 'app-root',
  templateUrl: 'app.component.html',
  styleUrls: ['app.component.scss'],
  imports: [
    DatePipe, IonApp, IonRouterOutlet, IonMenu, IonHeader, IonToolbar, IonTitle, IonContent,
    IonList, IonListHeader, IonItem, IonIcon, IonLabel, IonNote, IonButton,
    IonSpinner,
  ],
})
export class AppComponent {
  // SyncService se inyecta aquí para que la sincronización automática funcione desde que abre la app.
  sync = inject(SyncService);
  network = inject(NetworkService);
  storage = inject(OfflineStorageService);
  roles = inject(RoleService);
  private menuCtrl = inject(MenuController);
  private toast = inject(ToastService);

  constructor() {
    addIcons({
      listOutline, timeOutline, searchOutline, checkmarkCircleOutline, syncOutline,
      wifiOutline, cloudOfflineOutline, cloudUploadOutline, saveOutline, informationCircleOutline,
      // Íconos de marca usados en varias pantallas (categorías, estados, prioridad)
      constructOutline, bulbOutline, trashBinOutline, trailSignOutline, waterOutline,
      eyeOutline, checkmarkDoneOutline, flame, navigate, sparkles, ellipse,
      peopleOutline, shieldCheckmarkOutline,
    });
  }

  async setRole(role: Role) {
    if (role === this.roles.role()) return;
    await this.roles.setRole(role);
    await this.menuCtrl.close();
    this.toast.show(role === 'inspector'
      ? 'Modo inspector: ahora puedes cambiar estados y eliminar reportes.'
      : 'Modo vecino: puedes crear reportes y seguir su estado.');
  }

  async syncNow() {
    const sent = await this.sync.syncNow();
    await this.menuCtrl.close();
    const message = sent > 0 ? `Se enviaron ${sent} reporte(s) pendientes.` : 'Todo está al día.';
    this.toast.show(message);
  }
}
