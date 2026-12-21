import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { catchError, map } from 'rxjs/operators';

// Forma (resumida) de la respuesta de Nominatim. Solo tipamos lo que usamos.
interface NominatimResponse {
  name?: string;          // nombre del lugar (ej. "Plaza de Armas")
  display_name?: string;
  address?: {
    road?: string;
    pedestrian?: string;
    square?: string;
    amenity?: string;
    residential?: string;
    neighbourhood?: string;
    hamlet?: string;
    house_number?: string;
    suburb?: string;
    city?: string;
    town?: string;
    village?: string;
    municipality?: string;
  };
}

// Servicio de "enriquecimiento por ubicación":
// transforma coordenadas GPS en una dirección legible usando la API pública
// de OpenStreetMap Nominatim (geocodificación inversa). No requiere API key.
@Injectable({ providedIn: 'root' })
export class GeoService {
  private http = inject(HttpClient);
  private url = 'https://nominatim.openstreetmap.org/reverse';

  // Ej: (-33.4489, -70.6693) -> "Alameda 1234, Santiago"
  reverseGeocode(lat: number, lng: number): Observable<string> {
    const params = new HttpParams()
      .set('lat', lat)
      .set('lon', lng)
      .set('format', 'jsonv2')
      .set('zoom', 18)            // nivel de detalle: calle / edificio
      .set('accept-language', 'es'); // respuesta en español

    return this.http.get<NominatimResponse>(this.url, { params }).pipe(
      map((res) => this.formatAddress(res)),
      // Si la API falla, no rompemos nada: simplemente no hay dirección.
      catchError(() => of(''))
    );
  }

  // Arma una dirección corta: "Calle Número, Comuna".
  private formatAddress(res: NominatimResponse): string {
    const a = res.address;
    if (!a) return res.display_name ?? '';

    // 1) Calle y número, si existe.
    const street = [a.road || a.pedestrian, a.house_number].filter(Boolean).join(' ');

    // 2) Si no hay calle (plazas, parques, condominios), usamos el nombre del lugar.
    const place = street || res.name || a.square || a.amenity || a.residential || a.neighbourhood || a.hamlet || '';

    // 3) La comuna.
    const commune = a.city || a.town || a.village || a.municipality || a.suburb || '';

    // Si OSM no trajo calle ni nombre del lugar, usamos el texto completo (display_name),
    // que siempre viene ordenado de lo más específico a lo más general:
    // "Costanera Center, Avenida Andrés Bello, Providencia, Santiago, ..., Chile".
    if (!place && res.display_name) {
      const specific = res.display_name
        .split(',')
        .map((part) => part.trim())
        .filter((part) => part && part !== commune && !/^\d+$/.test(part)); // sin la comuna ni números sueltos
      if (specific.length) return [specific[0], commune].filter(Boolean).join(', ');
    }

    // Evitamos repetir: "Santiago, Santiago" -> "Santiago".
    const parts = place && place !== commune ? [place, commune] : [commune];
    return parts.filter(Boolean).join(', ') || res.display_name || '';
  }
}
