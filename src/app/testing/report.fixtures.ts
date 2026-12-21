import type { NewReport, PendingReport, Report } from '../models/report.model';

// Datos de prueba reutilizables (fixtures). Son valores ficticios:
// no provienen de MockAPI ni se envían a ningún servidor.

export function buildNewReport(overrides: Partial<NewReport> = {}): NewReport {
  return {
    title: 'Bache frente al paradero',
    description: 'Bache profundo en la pista derecha',
    category: 'bache',
    priority: 'media',
    status: 'pendiente',
    lat: -33.2217,
    lng: -70.6756,
    address: 'Avenida Principal 100, Colina',
    photo: '',
    createdAt: '2026-12-01T10:00:00.000Z',
    ...overrides,
  };
}

export function buildReport(overrides: Partial<Report> = {}): Report {
  return { id: '1', ...buildNewReport(), ...overrides };
}

export function buildPendingReport(overrides: Partial<PendingReport> = {}): PendingReport {
  return { tempId: 'local-1', ...buildNewReport(), ...overrides };
}

// Espera a que se resuelvan las promesas pendientes (sin usar temporizadores reales largos).
export function flushPromises(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}
