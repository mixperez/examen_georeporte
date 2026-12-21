import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { Subject, of, throwError } from 'rxjs';
import { vi } from 'vitest';

import type { Report } from '../models/report.model';
import { GeoService } from '../services/geo.service';
import { NetworkService } from '../services/network.service';
import { PeripheralsService } from '../services/peripherals.service';
import { ReportApiService } from '../services/report-api.service';
import { SyncService } from '../services/sync.service';
import { ToastService } from '../services/toast.service';
import { buildReport, flushPromises } from '../testing/report.fixtures';
import { NuevoPage } from './nuevo.page';

describe('NuevoPage (report form)', () => {
  const api = { create: vi.fn() };
  const toast = { show: vi.fn() };
  const router = { navigateByUrl: vi.fn() };
  const peripherals = { takePhoto: vi.fn(), getLocation: vi.fn(), vibrate: vi.fn() };
  const geo = { reverseGeocode: vi.fn() };
  const network = { online: signal(true) };
  const sync = { queueReport: vi.fn() };
  let page: NuevoPage;

  function fillValidForm() {
    page.form.setValue({
      title: '  Bache en la vereda  ',
      description: 'Bache profundo frente al paradero',
      category: 'bache',
      priority: 'alta',
    });
    page.location.set({ lat: -33.4489, lng: -70.6693, accuracy: 5 });
    page.address.set('Plaza de Armas, Santiago');
    page.photo.set('data:image/jpeg;base64,AAA');
  }

  beforeEach(() => {
    vi.clearAllMocks();
    network.online.set(true);
    sync.queueReport.mockResolvedValue(undefined);
    geo.reverseGeocode.mockReturnValue(of('Plaza de Armas, Santiago'));

    TestBed.configureTestingModule({
      providers: [
        { provide: ReportApiService, useValue: api },
        { provide: ToastService, useValue: toast },
        { provide: Router, useValue: router },
        { provide: PeripheralsService, useValue: peripherals },
        { provide: GeoService, useValue: geo },
        { provide: NetworkService, useValue: network },
        { provide: SyncService, useValue: sync },
      ],
    });
    page = TestBed.createComponent(NuevoPage).componentInstance;
  });

  describe('validation', () => {
    it('starts invalid and does not show errors before the user touches a field', () => {
      expect(page.form.invalid).toBe(true);
      expect(page.errorOf('title')).toBe('');
      expect(page.errorOf('category')).toBe('');
    });

    it('marks required fields once they are touched', () => {
      page.form.controls.title.markAsTouched();
      page.form.controls.description.markAsTouched();
      page.form.controls.category.markAsTouched();

      expect(page.errorOf('title')).toBe('Este campo es obligatorio.');
      expect(page.errorOf('description')).toBe('Este campo es obligatorio.');
      expect(page.errorOf('category')).toBe('Este campo es obligatorio.');
    });

    it('applies the minimum and maximum length rules', () => {
      const { title, description } = page.form.controls;
      title.markAsTouched();
      description.markAsTouched();

      title.setValue('Bach');
      description.setValue('Corto');
      expect(page.errorOf('title')).toBe('Debe tener al menos 5 caracteres.');
      expect(page.errorOf('description')).toBe('Debe tener al menos 10 caracteres.');

      title.setValue('x'.repeat(61));
      expect(page.errorOf('title')).toBe('Máximo 60 caracteres.');
    });

    it('rejects an invalid form: marks every field and does not call the API', () => {
      page.save();

      expect(page.form.controls.title.touched).toBe(true);
      expect(page.form.controls.description.touched).toBe(true);
      expect(toast.show).toHaveBeenCalledWith('Revisa los campos marcados en rojo.', 'warning');
      expect(api.create).not.toHaveBeenCalled();
      expect(page.saving()).toBe(false);
    });

    it('accepts valid data and reports the progress of the five steps', () => {
      expect(page.progress()).toBe(0);

      fillValidForm();

      expect(page.form.valid).toBe(true);
      expect(page.progress()).toBe(1);
    });
  });

  describe('saving online', () => {
    it('sends a trimmed report with status "pendiente", location, address and photo', () => {
      api.create.mockReturnValue(of(buildReport()));
      fillValidForm();

      page.save();

      expect(api.create).toHaveBeenCalledTimes(1);
      expect(api.create).toHaveBeenCalledWith({
        title: 'Bache en la vereda',
        description: 'Bache profundo frente al paradero',
        category: 'bache',
        priority: 'alta',
        status: 'pendiente',
        lat: -33.4489,
        lng: -70.6693,
        address: 'Plaza de Armas, Santiago',
        photo: 'data:image/jpeg;base64,AAA',
        createdAt: expect.any(String),
      });
    });

    it('keeps saving() true while the request is in progress (the submit button is disabled with it)', () => {
      const response = new Subject<Report>();
      api.create.mockReturnValue(response);
      fillValidForm();

      page.save();
      expect(page.saving()).toBe(true);

      response.next(buildReport());
      response.complete();
      expect(page.saving()).toBe(false);
    });

    it('clears the form, vibrates, confirms and goes back to the list after a successful save', () => {
      api.create.mockReturnValue(of(buildReport()));
      fillValidForm();

      page.save();

      expect(page.form.getRawValue()).toEqual({ title: '', description: '', category: '', priority: 'media' });
      expect(page.photo()).toBe('');
      expect(page.location()).toBeNull();
      expect(page.address()).toBe('');
      expect(peripherals.vibrate).toHaveBeenCalledTimes(1);
      expect(toast.show).toHaveBeenCalledWith('Reporte creado correctamente.', 'success');
      expect(router.navigateByUrl).toHaveBeenCalledWith('/tabs/reportes');
    });

    it('shows the API error and keeps the data when the server rejects the report', () => {
      api.create.mockReturnValue(throwError(() => new Error('La solicitud no es válida.')));
      fillValidForm();

      page.save();

      expect(toast.show).toHaveBeenCalledWith('La solicitud no es válida.', 'danger');
      expect(sync.queueReport).not.toHaveBeenCalled();
      expect(page.saving()).toBe(false);
      expect(page.form.controls.title.value).toBe('  Bache en la vereda  ');
    });

    it('moves the report to the offline queue when the connection drops during the request', async () => {
      api.create.mockReturnValue(throwError(() => new Error('Sin conexión con el servidor.')));
      fillValidForm();

      page.save();
      await flushPromises();

      expect(sync.queueReport).toHaveBeenCalledTimes(1);
      expect(toast.show).toHaveBeenCalledWith(expect.stringContaining('Sin conexión'), 'warning');
    });
  });

  describe('saving offline', () => {
    it('queues the report locally instead of calling the API', async () => {
      network.online.set(false);
      fillValidForm();

      page.save();
      await flushPromises();

      expect(api.create).not.toHaveBeenCalled();
      expect(sync.queueReport).toHaveBeenCalledWith(
        expect.objectContaining({ title: 'Bache en la vereda', status: 'pendiente' }),
      );
      expect(toast.show).toHaveBeenCalledWith(
        'Sin conexión: el reporte quedó guardado y se enviará solo al volver internet.',
        'warning',
      );
      expect(page.form.controls.title.value).toBe('');
    });
  });

  describe('peripherals', () => {
    it('stores the photo returned by the camera', async () => {
      peripherals.takePhoto.mockResolvedValue('data:image/jpeg;base64,BBB');

      await page.takePhoto();

      expect(page.photo()).toBe('data:image/jpeg;base64,BBB');
    });

    it('keeps the form unchanged when the user cancels the camera', async () => {
      peripherals.takePhoto.mockResolvedValue('');

      await page.takePhoto();

      expect(page.photo()).toBe('');
      expect(toast.show).not.toHaveBeenCalled();
    });

    it('shows the camera error message (for example, permission denied)', async () => {
      peripherals.takePhoto.mockRejectedValue(
        new Error('Sin permiso para usar la cámara. Puedes activarlo en Ajustes.'),
      );

      await page.takePhoto();

      expect(toast.show).toHaveBeenCalledWith(
        'Sin permiso para usar la cámara. Puedes activarlo en Ajustes.',
        'danger',
      );
    });

    it('saves the coordinates and asks Nominatim for the address', async () => {
      peripherals.getLocation.mockResolvedValue({ lat: -33.4489, lng: -70.6693, accuracy: 5 });

      await page.getLocation(true);

      expect(peripherals.getLocation).toHaveBeenCalledWith(true);
      expect(page.location()).toEqual({ lat: -33.4489, lng: -70.6693, accuracy: 5 });
      expect(geo.reverseGeocode).toHaveBeenCalledWith(-33.4489, -70.6693);
      expect(page.address()).toBe('Plaza de Armas, Santiago');
      expect(page.locating()).toBe(false);
    });

    it('shows the GPS error without blocking the form', async () => {
      peripherals.getLocation.mockRejectedValue(
        new Error('No se pudo obtener la ubicación. Revisa que el GPS esté activo.'),
      );

      await page.getLocation();

      expect(page.locationError()).toBe('No se pudo obtener la ubicación. Revisa que el GPS esté activo.');
      expect(page.location()).toBeNull();
      expect(page.locating()).toBe(false);
    });
  });
});
