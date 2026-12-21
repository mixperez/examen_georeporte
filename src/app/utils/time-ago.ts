// Convierte una fecha en texto relativo y amigable: "hace 5 min", "hace 2 h".
// Es más fácil de entender de un vistazo que "18/12/2026 21:46".
export function timeAgo(iso: string): string {
  const date = new Date(iso);
  const diff = Date.now() - date.getTime();
  if (isNaN(diff)) return '';

  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return 'recién';
  if (minutes < 60) return `hace ${minutes} min`;

  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `hace ${hours} h`;

  const days = Math.floor(hours / 24);
  if (days < 30) return days === 1 ? 'ayer' : `hace ${days} días`;

  return date.toLocaleDateString('es-CL');
}

// Saludo según la hora del día.
export function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Buenos días';
  if (hour < 20) return 'Buenas tardes';
  return 'Buenas noches';
}
