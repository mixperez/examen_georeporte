import { Injectable, inject } from '@angular/core';
import { ToastController } from '@ionic/angular';

// Un solo lugar para mostrar mensajes breves (antes había una copia en cada página).
@Injectable({ providedIn: 'root' })
export class ToastService {
  private toastCtrl = inject(ToastController);

  async show(message: string, color: 'success' | 'warning' | 'danger' = 'success') {
    const toast = await this.toastCtrl.create({ message, color, duration: 2500, position: 'top' });
    await toast.present();
  }
}
