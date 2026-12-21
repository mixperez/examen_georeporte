// Modelo de datos de un reporte (la "M" de MVVM).
// Define qué forma tiene un reporte en toda la app.

export type ReportStatus = 'pendiente' | 'revision' | 'resuelto';
export type ReportPriority = 'baja' | 'media' | 'alta';
export type ReportCategory = 'bache' | 'luminaria' | 'basura' | 'senaletica' | 'agua';

export interface Report {
  id: string;
  title: string;
  description: string;
  category: ReportCategory;
  priority: ReportPriority;
  status: ReportStatus;
  lat: number;
  lng: number;
  address: string;
  photo: string;
  createdAt: string;
}

// Para crear un reporte no enviamos el id: lo genera MockAPI.
export type NewReport = Omit<Report, 'id'>;

// Etiquetas para mostrar en pantalla (con tildes y ñ).
// La API guarda el valor simple (ej. 'senaletica') y el usuario ve 'Señalética'.
export const CATEGORY_LABELS: Record<ReportCategory, string> = {
  bache: 'Bache',
  luminaria: 'Luminaria',
  basura: 'Microbasural',
  senaletica: 'Señalética',
  agua: 'Fuga de agua',
};

export const STATUS_LABELS: Record<ReportStatus, string> = {
  pendiente: 'Pendiente',
  revision: 'En revisión',
  resuelto: 'Resuelto',
};

export const PRIORITY_LABELS: Record<ReportPriority, string> = {
  baja: 'Baja',
  media: 'Media',
  alta: 'Alta',
};

// Color de Ionic para cada estado (se usa en los badges).
export const STATUS_COLORS: Record<ReportStatus, string> = {
  pendiente: 'warning',
  revision: 'tertiary',
  resuelto: 'success',
};

// Ícono de cada estado.
export const STATUS_ICONS: Record<ReportStatus, string> = {
  pendiente: 'time-outline',
  revision: 'eye-outline',
  resuelto: 'checkmark-done-outline',
};

// Orden del ciclo de vida de un reporte: pendiente -> en revisión -> resuelto.
export const STATUS_FLOW: ReportStatus[] = ['pendiente', 'revision', 'resuelto'];

// Devuelve el siguiente estado del ciclo (o null si ya está resuelto).
export function nextStatus(status: ReportStatus): ReportStatus | null {
  const index = STATUS_FLOW.indexOf(status);
  return index >= 0 && index < STATUS_FLOW.length - 1 ? STATUS_FLOW[index + 1] : null;
}

// Ícono y color propio de cada categoría: así se reconocen de un vistazo.
export const CATEGORY_ICONS: Record<ReportCategory, string> = {
  bache: 'construct-outline',
  luminaria: 'bulb-outline',
  basura: 'trash-bin-outline',
  senaletica: 'trail-sign-outline',
  agua: 'water-outline',
};

// Colores de los pines del mapa según el estado (mismos tonos que las pastillas).
export const STATUS_PIN_COLORS: Record<ReportStatus, string> = {
  pendiente: '#d9930f',
  revision: '#2b6cb0',
  resuelto: '#0e9384',
};

// Explicación corta de cada estado (se muestra al cambiarlo).
export const STATUS_HINTS: Record<ReportStatus, string> = {
  pendiente: 'Recibido, esperando revisión',
  revision: 'Alguien ya lo está viendo',
  resuelto: 'El problema fue solucionado',
};

// Reporte creado sin conexión que espera en la cola local para enviarse.
// tempId es un id temporal (MockAPI todavía no le ha asignado uno real).
export interface PendingReport extends NewReport {
  tempId: string;
}

// ---------- Utilidades compartidas (antes estaban copiadas en varias páginas) ----------

// ¿El reporte tiene una foto real? (base64 o URL; evita imágenes rotas con datos de prueba)
export function hasPhoto(r: { photo?: string }): boolean {
  return !!r.photo && (r.photo.startsWith('data:image') || r.photo.startsWith('http'));
}

// Opciones de filtro por estado: las usan la lista y el mapa.
export type StatusFilter = ReportStatus | 'todos';

export const FILTER_OPTIONS: { value: StatusFilter; label: string }[] = [
  { value: 'todos', label: 'Todos' },
  { value: 'pendiente', label: 'Pendientes' },
  { value: 'revision', label: 'En revisión' },
  { value: 'resuelto', label: 'Resueltos' },
];

// Cuenta cuántos reportes hay en cada estado.
export function countByStatus(reports: Report[]): Record<StatusFilter, number> {
  return {
    todos: reports.length,
    pendiente: reports.filter((r) => r.status === 'pendiente').length,
    revision: reports.filter((r) => r.status === 'revision').length,
    resuelto: reports.filter((r) => r.status === 'resuelto').length,
  };
}
