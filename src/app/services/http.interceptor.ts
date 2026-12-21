import { HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { retry, timeout, tap } from 'rxjs';

// Interceptor HTTP: TODAS las llamadas de la app pasan por aquí antes de salir.
// Es un solo lugar para aplicar buenas prácticas de red:
//  - Timeout: si el servidor no responde en 10 s, se corta (no queda "cargando" para siempre).
//  - Retry: si una consulta GET falla por un problema pasajero, se reintenta 2 veces.
//  - Medición de latencia: muestra en consola cuánto tardó cada llamada.
export const httpInterceptor: HttpInterceptorFn = (req, next) => {
  const start = performance.now();

  // Cabecera común para todas las peticiones.
  const request = req.clone({ setHeaders: { Accept: 'application/json' } });

  let response$ = next(request).pipe(timeout(10000));

  // Solo reintentamos lecturas (GET): repetir un POST podría crear reportes duplicados.
  if (req.method === 'GET') {
    response$ = response$.pipe(retry({ count: 2, delay: 1000 }));
  }

  return response$.pipe(
    tap((event) => {
      if (event instanceof HttpResponse) {
        const ms = Math.round(performance.now() - start);
        console.log(`[HTTP] ${req.method} ${req.urlWithParams} → ${event.status} (${ms} ms)`);
      }
    })
  );
};
