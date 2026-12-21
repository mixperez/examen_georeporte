import type { Routes } from '@angular/router';

import { TabsPage } from './tabs.page';

// Pestañas: Reportes · Mapa · Resumen.
// Cada una se carga con lazy loading (loadComponent): su código se descarga al entrar.
// "Nuevo reporte" ya no es pestaña: se abre desde el botón flotante (+).
export const routes: Routes = [
  {
    path: 'tabs',
    component: TabsPage,
    children: [
      {
        path: 'reportes',
        loadComponent: () => import('../reportes/reportes.page').then((m) => m.ReportesPage),
      },
      {
        path: 'mapa',
        loadComponent: () => import('../mapa/mapa.page').then((m) => m.MapaPage),
      },
      {
        path: 'resumen',
        loadComponent: () => import('../resumen/resumen.page').then((m) => m.ResumenPage),
      },
      { path: '', redirectTo: '/tabs/reportes', pathMatch: 'full' },
    ],
  },
  { path: '', redirectTo: '/tabs/reportes', pathMatch: 'full' },
];
