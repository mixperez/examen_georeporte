import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';

import { PeripheralsService } from './peripherals.service';

// Mocks de los plugins de Capacitor: las pruebas no necesitan cámara, GPS,
// emulador ni dispositivo. "native" decide si la app "cree" estar en Android.
const mocks = vi.hoisted(() => ({
  native: { value: true },
  camera: { checkPermissions: vi.fn(), requestPermissions: vi.fn(), getPhoto: vi.fn() },
  geolocation: { checkPermissions: vi.fn(), requestPermissions: vi.fn(), getCurrentPosition: vi.fn() },
  haptics: { impact: vi.fn() },
}));

vi.mock('@capacitor/core', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@capacitor/core')>();
  return { ...actual, Capacitor: { ...actual.Capacitor, isNativePlatform: () => mocks.native.value } };
});
vi.mock('@capacitor/camera', () => ({
  Camera: mocks.camera,
  CameraSource: { Prompt: 'PROMPT' },
  CameraResultType: { DataUrl: 'dataUrl' },
}));
vi.mock('@capacitor/geolocation', () => ({ Geolocation: mocks.geolocation }));
vi.mock('@capacitor/haptics', () => ({ Haptics: mocks.haptics, ImpactStyle: { Medium: 'MEDIUM' } }));

describe('PeripheralsService', () => {
  function createService(native = true): PeripheralsService {
    mocks.native.value = native; // se lee al crear el servicio
    return TestBed.inject(PeripheralsService);
  }

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.camera.checkPermissions.mockResolvedValue({ camera: 'granted' });
    mocks.camera.getPhoto.mockResolvedValue({ dataUrl: 'data:image/jpeg;base64,AAA' });
    mocks.geolocation.checkPermissions.mockResolvedValue({ location: 'granted' });
    mocks.geolocation.getCurrentPosition.mockResolvedValue({
      coords: { latitude: -33.4489, longitude: -70.6693, accuracy: 4.6 },
    });
    mocks.haptics.impact.mockResolvedValue(undefined);
  });

  describe('camera', () => {
    it('takes the photo directly when the permission is already granted', async () => {
      const service = createService();

      const photo = await service.takePhoto();

      expect(mocks.camera.requestPermissions).not.toHaveBeenCalled();
      expect(photo).toBe('data:image/jpeg;base64,AAA');
    });

    it('uses the configured quality and maximum dimensions to reduce the photo size', async () => {
      const service = createService();

      await service.takePhoto();

      expect(mocks.camera.getPhoto).toHaveBeenCalledWith(
        expect.objectContaining({
          source: 'PROMPT', // el usuario elige cámara o galería
          resultType: 'dataUrl',
          quality: 50,
          width: 600,
          height: 600,
          correctOrientation: true,
        }),
      );
    });

    it('asks only for the camera permission when it has not been decided yet', async () => {
      mocks.camera.checkPermissions.mockResolvedValue({ camera: 'prompt' });
      mocks.camera.requestPermissions.mockResolvedValue({ camera: 'granted' });
      const service = createService();

      const photo = await service.takePhoto();

      expect(mocks.camera.requestPermissions).toHaveBeenCalledWith({ permissions: ['camera'] });
      expect(photo).toBe('data:image/jpeg;base64,AAA');
    });

    it('rejects with a friendly message when the permission is denied, without opening the camera', async () => {
      mocks.camera.checkPermissions.mockResolvedValue({ camera: 'prompt' });
      mocks.camera.requestPermissions.mockResolvedValue({ camera: 'denied' });
      const service = createService();

      await expect(service.takePhoto()).rejects.toThrow(
        'Sin permiso para usar la cámara. Puedes activarlo en Ajustes.',
      );
      expect(mocks.camera.getPhoto).not.toHaveBeenCalled();
    });

    it('returns an empty value (not an error) when the user cancels the capture', async () => {
      mocks.camera.getPhoto.mockRejectedValue(new Error('User cancelled photos app'));
      const service = createService();

      await expect(service.takePhoto()).resolves.toBe('');
    });

    it('turns any other camera failure into a readable error', async () => {
      mocks.camera.getPhoto.mockRejectedValue(new Error('Camera unavailable'));
      const service = createService();

      await expect(service.takePhoto()).rejects.toThrow('No se pudo obtener la foto.');
    });

    it('skips native permission checks in the browser (ionic serve)', async () => {
      const service = createService(false);

      await service.takePhoto();

      expect(mocks.camera.checkPermissions).not.toHaveBeenCalled();
      expect(mocks.camera.getPhoto).toHaveBeenCalledTimes(1);
    });
  });

  describe('GPS', () => {
    it('returns latitude, longitude and the accuracy rounded to meters', async () => {
      const service = createService();

      expect(await service.getLocation()).toEqual({ lat: -33.4489, lng: -70.6693, accuracy: 5 });
    });

    it('uses high accuracy, a 10 second timeout and accepts a reading up to 10 seconds old', async () => {
      const service = createService();

      await service.getLocation();

      expect(mocks.geolocation.getCurrentPosition).toHaveBeenCalledWith({
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 10000,
      });
    });

    it('asks for a fresh reading (maximumAge 0) when the user refreshes the location', async () => {
      const service = createService();

      await service.getLocation(true);

      expect(mocks.geolocation.getCurrentPosition).toHaveBeenCalledWith(expect.objectContaining({ maximumAge: 0 }));
    });

    it('rejects with a friendly message when the location permission is denied', async () => {
      mocks.geolocation.checkPermissions.mockResolvedValue({ location: 'prompt' });
      mocks.geolocation.requestPermissions.mockResolvedValue({ location: 'denied' });
      const service = createService();

      await expect(service.getLocation()).rejects.toThrow('Sin permiso de ubicación. Puedes activarlo en Ajustes.');
      expect(mocks.geolocation.getCurrentPosition).not.toHaveBeenCalled();
    });

    it('turns a GPS error or timeout into a readable error', async () => {
      mocks.geolocation.getCurrentPosition.mockRejectedValue(new Error('Timeout expired'));
      const service = createService();

      await expect(service.getLocation()).rejects.toThrow(
        'No se pudo obtener la ubicación. Revisa que el GPS esté activo.',
      );
    });
  });

  describe('vibration', () => {
    it('vibrates with a medium impact to confirm an action', async () => {
      const service = createService();

      await service.vibrate();

      expect(mocks.haptics.impact).toHaveBeenCalledWith({ style: 'MEDIUM' });
    });

    it('ignores devices without vibration instead of failing', async () => {
      mocks.haptics.impact.mockRejectedValue(new Error('Not implemented on web.'));
      const service = createService();

      await expect(service.vibrate()).resolves.toBeUndefined();
    });
  });
});
