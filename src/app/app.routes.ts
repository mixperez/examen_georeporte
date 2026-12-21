import type { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    loadChildren: () => import('./tabs/tabs.routes').then((m) => m.routes),
  },
  {
    // Formulario de nuevo reporte: pantalla completa, se abre con el botón flotante.
    path: 'nuevo',
    loadComponent: () => import('./nuevo/nuevo.page').then((m) => m.NuevoPage),
  },
  {
    // Ruta con parámetro: /reporte/3 abre el detalle del reporte con id 3.
    path: 'reporte/:id',
    loadComponent: () =>
      import('./reporte-detalle/reporte-detalle.page').then((m) => m.ReporteDetallePage),
  },
];
