import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';

import type { Report } from '../models/report.model';
import { NetworkService } from '../services/network.service';
import { ReportFilterService } from '../services/report-filter.service';
import { ReportStoreService } from '../services/report-store.service';
import { RoleService } from '../services/role.service';
import { StatusActionsService } from '../services/status-actions.service';
import { SyncService } from '../services/sync.service';
import { buildReport } from '../testing/report.fixtures';
import { ReportesPage } from './reportes.page';

describe('ReportesPage (search and filters)', () => {
  const reports = signal<Report[]>([]);
  const store = {
    reports,
    loading: signal(false),
    fromCache: signal(false),
    errorMessage: signal(''),
    load: vi.fn(),
  };
  let page: ReportesPage;
  let filter: ReportFilterService;

  const ids = () => page.filteredReports().map((r) => r.id);

  beforeEach(() => {
    reports.set([
      buildReport({
        id: '1',
        title: 'Bache en Avenida Principal',
        address: 'Avenida Principal 100, Colina',
        status: 'pendiente',
      }),
      buildReport({ id: '2', title: 'Luminaria apagada', address: 'Pasaje Los Robles 22, Colina', status: 'revision' }),
      buildReport({
        id: '3',
        title: 'Microbasural en la plaza',
        address: 'Plaza de Armas, Santiago',
        status: 'resuelto',
      }),
      buildReport({ id: '4', title: 'Bache sin dirección', address: '', status: 'pendiente' }),
    ]);
    store.load.mockReset();

    TestBed.configureTestingModule({
      providers: [
        { provide: ReportStoreService, useValue: store },
        { provide: StatusActionsService, useValue: { changeStatus: vi.fn(), applyStatus: vi.fn() } },
        { provide: NetworkService, useValue: { online: signal(true) } },
        { provide: RoleService, useValue: { isInspector: signal(false) } },
        { provide: SyncService, useValue: { pending: signal([]) } },
      ],
    });

    // Solo creamos la clase: las pruebas evalúan la lógica, no el HTML.
    page = TestBed.createComponent(ReportesPage).componentInstance;
    filter = TestBed.inject(ReportFilterService);
  });

  it('shows every report when there is no search text and the filter is "todos"', () => {
    expect(ids()).toEqual(['1', '2', '3', '4']);
  });

  it('filters reports by status', () => {
    page.setFilter('revision');

    expect(ids()).toEqual(['2']);
  });

  it('searches by title ignoring upper and lower case', () => {
    page.onSearch(new CustomEvent('ionInput', { detail: { value: 'BACHE' } }));

    expect(ids()).toEqual(['1', '4']);
  });

  it('searches by address and ignores surrounding spaces', () => {
    page.onSearch(new CustomEvent('ionInput', { detail: { value: '  colina ' } }));

    expect(ids()).toEqual(['1', '2']);
  });

  it('combines the search text with the status filter', () => {
    page.setFilter('pendiente');
    page.onSearch(new CustomEvent('ionInput', { detail: { value: 'avenida' } }));

    expect(ids()).toEqual(['1']);
  });

  it('handles reports whose address is missing in the API response', () => {
    // MockAPI puede devolver un registro sin el campo address.
    reports.update((list) => [
      ...list,
      { ...buildReport({ id: '5', title: 'Fuga de agua' }), address: undefined as unknown as string },
    ]);

    page.onSearch(new CustomEvent('ionInput', { detail: { value: 'robles' } }));

    expect(ids()).toEqual(['2']);
  });

  it('returns an empty list when nothing matches', () => {
    page.onSearch(new CustomEvent('ionInput', { detail: { value: 'no existe este reporte' } }));

    expect(page.filteredReports()).toEqual([]);
  });

  it('treats a cleared search bar (null value) as an empty search', () => {
    page.onSearch(new CustomEvent('ionInput', { detail: { value: null } }));

    expect(page.searchText()).toBe('');
    expect(ids()).toHaveLength(4);
  });

  it('shares the status filter with other screens through ReportFilterService', () => {
    // La pestaña Mapa cambia el mismo servicio: la lista debe reaccionar.
    filter.status.set('resuelto');
    expect(ids()).toEqual(['3']);

    // Y al revés: el filtro elegido en la lista queda disponible para el mapa.
    page.setFilter('pendiente');
    expect(filter.status()).toBe('pendiente');
  });

  it('updates the list when the shared store changes', () => {
    reports.update((list) => list.filter((r) => r.id !== '1'));

    expect(ids()).toEqual(['2', '3', '4']);
    expect(page.counts()).toEqual({ todos: 3, pendiente: 1, revision: 1, resuelto: 1 });
  });

  it('clears the search text and the status filter together', () => {
    page.setFilter('resuelto');
    page.onSearch(new CustomEvent('ionInput', { detail: { value: 'plaza' } }));

    page.clearFilters();

    expect(page.searchText()).toBe('');
    expect(filter.status()).toBe('todos');
    expect(ids()).toHaveLength(4);
  });

  it('reloads the shared store every time the tab is entered', () => {
    page.ionViewWillEnter();

    expect(store.load).toHaveBeenCalledTimes(1);
  });
});
