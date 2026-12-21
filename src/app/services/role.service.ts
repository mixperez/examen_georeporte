import { Injectable, computed, signal } from '@angular/core';
import { Preferences } from '@capacitor/preferences';

export type Role = 'vecino' | 'inspector';

// Rol de quien usa la app (SIMULADO, solo para la demo).
//  - Vecino: crea reportes y sigue su estado.
//  - Inspector: además cambia estados y elimina reportes.
//
// IMPORTANTE: esto solo cambia lo que se MUESTRA. MockAPI no tiene usuarios ni permisos,
// así que una restricción real necesita un backend con autenticación
// (por ejemplo, Firebase Auth + reglas de seguridad).
@Injectable({ providedIn: 'root' })
export class RoleService {
  private KEY = 'user_role';

  role = signal<Role>('vecino');
  isInspector = computed(() => this.role() === 'inspector');

  constructor() {
    // Recordamos el rol elegido entre una sesión y otra.
    Preferences.get({ key: this.KEY }).then(({ value }) => {
      if (value === 'vecino' || value === 'inspector') this.role.set(value);
    });
  }

  async setRole(role: Role) {
    this.role.set(role);
    await Preferences.set({ key: this.KEY, value: role });
  }
}
