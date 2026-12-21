import { Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import {
  IonHeader, IonToolbar, IonTitle, IonContent, IonButtons, IonBackButton, IonInput,
  IonTextarea, IonButton, IonSpinner, IonNote, IonIcon, IonProgressBar,
} from '@ionic/angular';

import { addIcons } from 'ionicons';
import { cameraOutline, locateOutline, trashOutline, locationOutline } from 'ionicons/icons';

import { ReportApiService } from '../services/report-api.service';
import { Coordinates, PeripheralsService } from '../services/peripherals.service';
import { GeoService } from '../services/geo.service';
import { NetworkService } from '../services/network.service';
import { SyncService } from '../services/sync.service';
import { ToastService } from '../services/toast.service';
import {
  NewReport, ReportCategory, ReportPriority, CATEGORY_LABELS, CATEGORY_ICONS,
  PRIORITY_LABELS,
} from '../models/report.model';

@Component({
  selector: 'app-nuevo',
  templateUrl: 'nuevo.page.html',
  styleUrls: ['nuevo.page.scss'],
  imports: [
    ReactiveFormsModule, IonHeader, IonToolbar, IonTitle, IonContent, IonButtons, IonBackButton,
    IonInput, IonTextarea, IonButton, IonSpinner, IonNote, IonIcon, IonProgressBar,
  ],
})
export class NuevoPage {
  private fb = inject(FormBuilder);
  private api = inject(ReportApiService);
  private toast = inject(ToastService);
  private router = inject(Router);
  private peripherals = inject(PeripheralsService);
  private geo = inject(GeoService);
  private network = inject(NetworkService);
  private sync = inject(SyncService);

  // true mientras se envía el reporte: desactiva el botón y evita envíos duplicados.
  saving = signal(false);

  // Datos que vienen de los periféricos.
  photo = signal('');                              // foto en base64
  location = signal<Coordinates | null>(null);     // coordenadas GPS
  locating = signal(false);                        // buscando ubicación...
  locationError = signal('');
  address = signal('');                            // dirección legible (Nominatim)

  // Opciones de los selects, armadas desde los diccionarios del modelo.
  categories = Object.entries(CATEGORY_LABELS) as [ReportCategory, string][];
  priorities = Object.entries(PRIORITY_LABELS) as [ReportPriority, string][];
  categoryIcons = CATEGORY_ICONS;

  // Formulario reactivo: cada campo con sus reglas de validación.
  form = this.fb.nonNullable.group({
    title: ['', [Validators.required, Validators.minLength(5), Validators.maxLength(60)]],
    description: ['', [Validators.required, Validators.minLength(10)]],
    category: ['' as ReportCategory | '', Validators.required],
    priority: ['media' as ReportPriority, Validators.required],
  });

  constructor() {
    addIcons({ cameraOutline, locateOutline, trashOutline, locationOutline });
  }

  // Al entrar a la pestaña, buscamos la ubicación automáticamente.
  ionViewWillEnter() {
    if (!this.location()) this.getLocation();
  }

  async takePhoto() {
    try {
      const dataUrl = await this.peripherals.takePhoto();
      if (dataUrl) this.photo.set(dataUrl); // vacío = el usuario canceló
    } catch (err: any) {
      this.toast.show(err.message, 'danger');
    }
  }

  removePhoto() {
    this.photo.set('');
  }

  async getLocation(fresh = false) {
    this.locating.set(true);
    this.locationError.set('');
    try {
      const coords = await this.peripherals.getLocation(fresh);
      this.location.set(coords);

      // Con las coordenadas, pedimos la dirección a Nominatim.
      this.address.set('');
      this.geo.reverseGeocode(coords.lat, coords.lng).subscribe((addr) => this.address.set(addr));
    } catch (err: any) {
      // No bloqueamos el formulario: se puede guardar igual, sin coordenadas.
      this.locationError.set(err.message);
    } finally {
      this.locating.set(false);
    }
  }

  // Selección de categoría y prioridad con botones (en vez de un menú desplegable).
  selectCategory(category: ReportCategory) {
    this.form.controls.category.setValue(category);
    this.form.controls.category.markAsTouched();
  }

  selectPriority(priority: ReportPriority) {
    this.form.controls.priority.setValue(priority);
  }

  // Progreso del formulario: cuántos de los 5 pasos están listos (0 a 1).
  // Le muestra al usuario cuánto le falta, sin sorpresas al final.
  progress(): number {
    const c = this.form.controls;
    const steps = [c.title.valid, c.description.valid, c.category.valid, !!this.photo(), !!this.location()];
    return steps.filter(Boolean).length / steps.length;
  }

  // Devuelve el mensaje de error de un campo (o '' si está bien).
  // Solo muestra el error si el usuario ya tocó el campo.
  errorOf(field: 'title' | 'description' | 'category'): string {
    const control = this.form.controls[field];
    if (!control.touched || control.valid) return '';

    if (control.hasError('required')) return 'Este campo es obligatorio.';
    if (control.hasError('minlength')) {
      return `Debe tener al menos ${control.errors?.['minlength'].requiredLength} caracteres.`;
    }
    if (control.hasError('maxlength')) {
      return `Máximo ${control.errors?.['maxlength'].requiredLength} caracteres.`;
    }
    return '';
  }

  save() {
    // Si falta algo, marcamos todos los campos para que se vean los errores.
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.toast.show('Revisa los campos marcados en rojo.', 'warning');
      return;
    }

    this.saving.set(true);
    const values = this.form.getRawValue();

    const report: NewReport = {
      title: values.title.trim(),
      description: values.description.trim(),
      category: values.category as ReportCategory,
      priority: values.priority,
      status: 'pendiente', // todo reporte nuevo parte como pendiente
      lat: this.location()?.lat ?? 0,
      lng: this.location()?.lng ?? 0,
      address: this.address(),
      photo: this.photo(),
      createdAt: new Date().toISOString(),
    };

    // OFFLINE-FIRST: si no hay internet, guardamos en la cola local y listo.
    if (!this.network.online()) {
      this.saveOffline(report);
      return;
    }

    this.api.create(report).subscribe({
      next: () => this.finishSave('Reporte creado correctamente.', 'success'),
      error: (err: Error) => {
        // Si se cortó la conexión justo al enviar, también lo dejamos en la cola.
        if (err.message.includes('conexión') || err.message.includes('tardó')) {
          this.saveOffline(report);
        } else {
          this.saving.set(false);
          this.toast.show(err.message, 'danger');
        }
      },
    });
  }

  private async saveOffline(report: NewReport) {
    await this.sync.queueReport(report);
    this.finishSave('Sin conexión: el reporte quedó guardado y se enviará solo al volver internet.', 'warning');
  }

  // Pasos comunes al terminar de guardar (online u offline).
  private finishSave(message: string, color: 'success' | 'warning') {
    this.saving.set(false);
    this.peripherals.vibrate(); // retroalimentación táctil
    this.toast.show(message, color);
    this.form.reset(); // limpieza automática tras guardar
    this.photo.set('');
    this.location.set(null); // la próxima vez se vuelve a buscar
    this.address.set('');
    // Quitamos el foco del botón antes de cambiar de pestaña (accesibilidad).
    (document.activeElement as HTMLElement | null)?.blur();
    this.router.navigateByUrl('/tabs/reportes');
  }

}
