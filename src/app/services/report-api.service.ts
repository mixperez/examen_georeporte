import type { HttpErrorResponse } from '@angular/common/http';
import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { Observable} from 'rxjs';
import { TimeoutError, throwError } from 'rxjs';
import { catchError, map } from 'rxjs/operators';

import { environment } from '../../environments/environment';
import type { NewReport, Report } from '../models/report.model';

// Servicio que habla con la API REST de MockAPI.
// providedIn: 'root' = una sola instancia para toda la app (Singleton)
// y Angular la entrega donde se pida (Inyección de Dependencias).
@Injectable({ providedIn: 'root' })
export class ReportApiService {
  private http = inject(HttpClient);
  private url = `${environment.apiUrl}/reports`;

  // GET /reports -> lista de reportes
  getAll(): Observable<Report[]> {
    return this.http.get<Report[]>(this.url).pipe(
      map((reports) => reports.map((r) => this.normalize(r))),
      catchError(this.handleError)
    );
  }

  // GET /reports/:id -> un reporte
  getById(id: string): Observable<Report> {
    return this.http.get<Report>(`${this.url}/${id}`).pipe(
      map((r) => this.normalize(r)),
      catchError(this.handleError)
    );
  }

  // POST /reports -> crear
  create(report: NewReport): Observable<Report> {
    return this.http.post<Report>(this.url, report).pipe(
      map((r) => this.normalize(r)),
      catchError(this.handleError)
    );
  }

  // PUT /reports/:id -> actualizar (por ejemplo, cambiar el estado)
  update(id: string, changes: Partial<Report>): Observable<Report> {
    return this.http.put<Report>(`${this.url}/${id}`, changes).pipe(
      map((r) => this.normalize(r)),
      catchError(this.handleError)
    );
  }

  // DELETE /reports/:id -> eliminar
  delete(id: string): Observable<Report> {
    return this.http.delete<Report>(`${this.url}/${id}`).pipe(
      catchError(this.handleError)
    );
  }

  // MockAPI a veces devuelve lat/lng como texto: los pasamos a número.
  private normalize(r: Report): Report {
    return { ...r, lat: Number(r.lat), lng: Number(r.lng) };
  }

  // Traduce los errores HTTP (4xx / 5xx / sin conexión) a mensajes claros.
  private handleError(error: HttpErrorResponse | TimeoutError) {
    let message = 'Ocurrió un error inesperado.';
    if (error instanceof TimeoutError) {
      message = 'El servidor tardó demasiado en responder.';
    } else if (error.status === 0) {
      message = 'Sin conexión con el servidor.';
    } else if (error.status === 404) {
      message = 'El reporte no existe.';
    } else if (error.status >= 400 && error.status < 500) {
      message = 'La solicitud no es válida.';
    } else if (error.status >= 500) {
      message = 'El servidor tuvo un problema, intenta más tarde.';
    }
    return throwError(() => new Error(message));
  }
}
