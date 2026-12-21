import { Component, ElementRef, computed, effect, inject, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  IonHeader, IonToolbar, IonTitle, IonContent, IonButtons, IonMenuButton, IonIcon, IonButton,
  IonFab, IonFabButton,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import { add, remove, locateOutline, closeOutline, cloudOfflineOutline } from 'ionicons/icons';
import * as L from 'leaflet';

import { ReportStoreService } from '../services/report-store.service';
import { NetworkService } from '../services/network.service';
import { PeripheralsService, Coordinates } from '../services/peripherals.service';
import { ReportFilterService } from '../services/report-filter.service';
import { StatusActionsService } from '../services/status-actions.service';
import { RoleService } from '../services/role.service';
import {
  Report, ReportStatus, StatusFilter, CATEGORY_ICONS, STATUS_LABELS, STATUS_PIN_COLORS,
  FILTER_OPTIONS, countByStatus, hasPhoto,
} from '../models/report.model';
import { timeAgo } from '../utils/time-ago';

// Centro por defecto si no hay GPS: Plaza de Armas de Santiago.
const DEFAULT_CENTER: L.LatLngTuple = [-33.4378, -70.6505];

@Component({
  selector: 'app-mapa',
  templateUrl: 'mapa.page.html',
  styleUrls: ['mapa.page.scss'],
  imports: [
    RouterLink, IonHeader, IonToolbar, IonTitle, IonContent, IonButtons, IonMenuButton, IonIcon,
    IonButton, IonFab, IonFabButton,
  ],
})
export class MapaPage {
  private store = inject(ReportStoreService);
  private peripherals = inject(PeripheralsService);
  private statusActions = inject(StatusActionsService);
  network = inject(NetworkService);
  roles = inject(RoleService);
  statusFilter = inject(ReportFilterService).status; // compartido con la lista

  // Contenedor del mapa en el HTML.
  private mapEl = viewChild.required<ElementRef<HTMLDivElement>>('map');

  private map?: L.Map;
  private markersLayer = L.layerGroup();
  private userMarker?: L.CircleMarker;

  reports = this.store.reports; // la misma lista que ven Reportes y Resumen
  selected = signal<Report | null>(null); // reporte tocado (se muestra en la hoja inferior)
  myLocation = signal<Coordinates | null>(null);

  // Solo reportes con coordenadas válidas y que pasan el filtro.
  visibleReports = computed(() => {
    const status = this.statusFilter();
    return this.reports().filter(
      (r) => this.hasCoords(r) && (status === 'todos' || r.status === status)
    );
  });

  counts = computed(() => countByStatus(this.reports().filter((r) => this.hasCoords(r))));

  filterOptions = FILTER_OPTIONS;

  statusLabels = STATUS_LABELS;
  categoryIcons = CATEGORY_ICONS;
  timeAgo = timeAgo;

  constructor() {
    addIcons({ add, remove, locateOutline, closeOutline, cloudOfflineOutline });

    // Cada vez que cambian los reportes visibles, redibujamos los pines.
    effect(() => this.drawMarkers(this.visibleReports()));
  }

  // Leaflet necesita que el contenedor ya tenga tamaño: por eso usamos ionViewDidEnter.
  async ionViewDidEnter() {
    if (!this.map) this.initMap();
    this.map!.invalidateSize(); // recalcula el tamaño al volver a la pestaña
    this.store.load();
    if (!this.myLocation()) this.locateMe(false);
  }

  private initMap() {
    this.map = L.map(this.mapEl().nativeElement, {
      zoomControl: false, // usamos nuestros propios botones
      attributionControl: true,
    }).setView(DEFAULT_CENTER, 15);

    // Mapa base de OpenStreetMap: gratis y sin API key.
    // Con CSS lo dejamos en tonos suaves (clase .gr-map) para que los pines de color resalten.
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '© colaboradores de OpenStreetMap',
    }).addTo(this.map);

    this.markersLayer.addTo(this.map);

    // Tocar el mapa (fuera de un pin) cierra la hoja inferior.
    this.map.on('click', () => this.selected.set(null));
  }

  private hasCoords(r: Report): boolean {
    return Number.isFinite(r.lat) && Number.isFinite(r.lng) && !(r.lat === 0 && r.lng === 0)
      && Math.abs(r.lat) <= 90 && Math.abs(r.lng) <= 180;
  }

  // Dibuja un pin por reporte, con el color de su estado.
  private drawMarkers(reports: Report[]) {
    this.markersLayer.clearLayers();
    for (const r of reports) {
      const marker = L.marker([r.lat, r.lng], {
        icon: this.pinIcon(r.status, this.selected()?.id === r.id),
        title: r.title, // texto accesible del pin
        keyboard: true,
      });
      marker.on('click', () => this.select(r));
      marker.addTo(this.markersLayer);
    }
  }

  // Ícono del pin: un SVG con forma de gota (divIcon, sin imágenes externas).
  private pinIcon(status: ReportStatus, big = false): L.DivIcon {
    const color = STATUS_PIN_COLORS[status] ?? '#5b6b78';
    const size = big ? 46 : 34;
    return L.divIcon({
      className: 'gr-pin',
      iconSize: [size, size * 1.25],
      iconAnchor: [size / 2, size * 1.25], // la punta del pin marca el lugar exacto
      html: `<svg width="${size}" height="${size * 1.25}" viewBox="0 0 32 40" aria-hidden="true">
        <path d="M16 1C8 1 2 7 2 15c0 11 14 24 14 24s14-13 14-24C30 7 24 1 16 1z" fill="${color}" stroke="#fff" stroke-width="2"/>
        <circle cx="16" cy="15" r="6" fill="#fff"/></svg>`,
    });
  }

  select(r: Report) {
    this.selected.set(r);
    this.drawMarkers(this.visibleReports()); // agranda el pin elegido
    this.map?.panTo([r.lat, r.lng], { animate: true });
  }

  closeSheet() {
    this.selected.set(null);
    this.drawMarkers(this.visibleReports());
  }

  setFilter(value: StatusFilter) {
    this.statusFilter.set(value);
    this.selected.set(null);
  }

  // Botones de zoom propios (con el mismo estilo de la app, y de 48 px para el dedo).
  zoomIn() {
    this.map?.zoomIn();
  }

  zoomOut() {
    this.map?.zoomOut();
  }

  // Centra el mapa en la ubicación del usuario (GPS del PeripheralsService).
  async locateMe(showErrors = true) {
    try {
      const coords = await this.peripherals.getLocation(showErrors); // botón = lectura nueva
      this.myLocation.set(coords);
      const latLng: L.LatLngTuple = [coords.lat, coords.lng];

      this.userMarker?.remove();
      this.userMarker = L.circleMarker(latLng, {
        radius: 8, color: '#ffffff', weight: 3, fillColor: '#0e9384', fillOpacity: 1,
      }).addTo(this.map!);

      this.map?.setView(latLng, 16, { animate: true });
    } catch (err) {
      if (showErrors) console.warn(err);
    }
  }

  // Distancia aproximada al reporte (fórmula de Haversine), para la hoja inferior.
  distanceTo(r: Report): string {
    const me = this.myLocation();
    if (!me) return '';
    const R = 6371000;
    const toRad = (d: number) => (d * Math.PI) / 180;
    const dLat = toRad(r.lat - me.lat);
    const dLng = toRad(r.lng - me.lng);
    const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(me.lat)) * Math.cos(toRad(r.lat)) * Math.sin(dLng / 2) ** 2;
    const meters = 2 * R * Math.asin(Math.sqrt(a));
    return meters < 1000 ? `a ${Math.round(meters)} m` : `a ${(meters / 1000).toFixed(1)} km`;
  }

  hasPhoto = hasPhoto;

  async changeStatus(r: Report) {
    // El servicio actualiza el almacén compartido; aquí solo refrescamos la hoja inferior.
    const updated = await this.statusActions.changeStatus(r);
    if (updated) this.selected.set({ ...r, ...updated });
  }
}
