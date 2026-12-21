import { Injectable, signal } from '@angular/core';
import { Network } from '@capacitor/network';

// Servicio que vigila la conexión a internet con @capacitor/network.
// Expone un signal "online" que cualquier página puede leer (patrón Observer):
// cuando cambia la conexión, todo lo que depende de él se actualiza solo.
@Injectable({ providedIn: 'root' })
export class NetworkService {
  online = signal(true);

  constructor() {
    // Estado inicial al abrir la app.
    Network.getStatus().then((status) => this.online.set(status.connected));

    // Escuchamos los cambios: se conecta / se desconecta.
    Network.addListener('networkStatusChange', (status) => {
      this.online.set(status.connected);
    });
  }
}
