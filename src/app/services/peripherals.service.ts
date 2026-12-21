import { Injectable } from '@angular/core';
import { Camera, CameraResultType, CameraSource } from '@capacitor/camera';
import { Capacitor } from '@capacitor/core';
import { Geolocation } from '@capacitor/geolocation';
import { Haptics, ImpactStyle } from '@capacitor/haptics';

export interface Coordinates {
  lat: number;
  lng: number;
  accuracy: number; // precisión en metros
}

// Servicio que encapsula los periféricos del dispositivo (cámara y GPS).
// Las páginas no hablan directo con los plugins de Capacitor: le piden todo a este servicio.
// Eso es el patrón Facade: una "fachada" simple que esconde los detalles de cada plugin.
@Injectable({ providedIn: 'root' })
export class PeripheralsService {
  // true si la app corre en Android/iOS, false si corre en el navegador (ionic serve).
  private isNative = Capacitor.isNativePlatform();

  // ---------- CÁMARA ----------

  // Saca una foto o la elige desde la galería (el usuario decide).
  // Devuelve la imagen como texto base64 (data URL) lista para mostrar y guardar.
  async takePhoto(): Promise<string> {
    if (this.isNative) {
      // Flujo de permisos: primero revisamos, y solo si falta lo pedimos.
      // Solo pedimos el permiso de CÁMARA: en Android 13+ la galería usa el selector
      // de fotos del sistema, que no necesita permiso (pedirlo puede dar error).
      let status = await Camera.checkPermissions();
      if (status.camera !== 'granted') {
        status = await Camera.requestPermissions({ permissions: ['camera'] });
      }
      if (status.camera === 'denied') {
        throw new Error('Sin permiso para usar la cámara. Puedes activarlo en Ajustes.');
      }
    }

    try {
      const photo = await Camera.getPhoto({
        source: CameraSource.Prompt,           // pregunta: cámara o galería
        resultType: CameraResultType.DataUrl,  // base64, fácil de mostrar y enviar
        quality: 50,                           // compresión JPEG (0-100)
        width: 600,                            // tamaño máximo: menos memoria y menos datos
        height: 600,
        correctOrientation: true,
        promptLabelHeader: 'Foto de la incidencia',
        promptLabelPhoto: 'Elegir de la galería',
        promptLabelPicture: 'Tomar foto',
        promptLabelCancel: 'Cancelar',
      });
      return photo.dataUrl ?? '';
    } catch (error: any) {
      // Si el usuario cancela no es un error real: devolvemos vacío.
      if (String(error?.message ?? '').toLowerCase().includes('cancel')) return '';
      throw new Error('No se pudo obtener la foto.');
    }
  }

  // ---------- GPS ----------

  // Obtiene la ubicación actual con un tiempo máximo de espera (timeout),
  // para que la app nunca se quede "pegada" buscando señal.
  // fresh = true -> pide una lectura nueva al GPS (no usa una ubicación guardada).
  async getLocation(fresh = false): Promise<Coordinates> {
    if (this.isNative) {
      let status = await Geolocation.checkPermissions();
      if (status.location !== 'granted') {
        status = await Geolocation.requestPermissions();
      }
      if (status.location !== 'granted') {
        throw new Error('Sin permiso de ubicación. Puedes activarlo en Ajustes.');
      }
    }

    try {
      const position = await Geolocation.getCurrentPosition({
        enableHighAccuracy: true, // usa el GPS (más preciso)
        timeout: 10000,           // máximo 10 segundos
        maximumAge: fresh ? 0 : 10000, // al actualizar a mano, siempre una lectura nueva
      });
      return {
        lat: position.coords.latitude,
        lng: position.coords.longitude,
        accuracy: Math.round(position.coords.accuracy),
      };
    } catch {
      throw new Error('No se pudo obtener la ubicación. Revisa que el GPS esté activo.');
    }
  }

  // ---------- VIBRACIÓN ----------

  // Pequeña vibración para confirmar una acción (ej. reporte guardado).
  // En el navegador no hace nada, por eso ignoramos el error.
  async vibrate(): Promise<void> {
    try {
      await Haptics.impact({ style: ImpactStyle.Medium });
    } catch {
      // sin vibración disponible: no pasa nada
    }
  }
}
