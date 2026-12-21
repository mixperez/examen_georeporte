import { Injectable, signal } from '@angular/core';

import { StatusFilter } from '../models/report.model';

// Guarda el filtro de estado elegido, para compartirlo entre el menú lateral
// y la pestaña Reportes. Si el menú lo cambia, la lista se filtra sola.
@Injectable({ providedIn: 'root' })
export class ReportFilterService {
  status = signal<StatusFilter>('todos');
}
