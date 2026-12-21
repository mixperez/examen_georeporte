# GeoReporte 📍

**Integrantes:** Sofía Benavente · Mixiu Pérez
**Asignatura:** Desarrollo de Aplicaciones Móviles (IF206IINF) · Instituto Profesional San Sebastián
**Docente:** Vicente Zapata Concha
**Evaluación:** Examen Final · Unidad de Cierre
**Video de presentación:** adjunto en la entrega como archivo comprimido.

---

## ¿Qué es GeoReporte?

GeoReporte es una aplicación móvil híbrida para **reportar incidencias urbanas**: baches, luminarias apagadas, microbasurales, señalética dañada o fugas de agua.

La idea es que avisar de un problema en tu barrio tome menos de un minuto: sacas una foto, la app detecta sola dónde estás, eliges el tipo de problema y listo. El reporte queda en un mapa y se puede seguir su avance (**Pendiente → En revisión → Resuelto**), como cuando rastreas un pedido.

## Funcionalidades

- **Lista de reportes** con buscador, filtros por estado en una cuadrícula de 2×2 y pull-to-refresh.
- **Mapa del barrio** (Leaflet + OpenStreetMap) con un pin por reporte, del color de su estado, y la distancia a tu ubicación.
- **Nuevo reporte** con formulario validado, foto desde la cámara o la galería (comprimida) y ubicación GPS automática.
- **Dirección automática**: las coordenadas se convierten en una dirección legible con OpenStreetMap Nominatim.
- **Detalle del reporte** con una línea de tiempo del estado, cambio de estado y eliminación con confirmación.
- **Resumen** con totales, conteo por estado y por categoría.
- **Modo sin conexión (offline-first)**: la app muestra la última lista guardada y los reportes creados sin internet quedan en una cola que se envía sola cuando vuelve la conexión.
- **Menú lateral** con el estado de la conexión, los reportes pendientes, la fecha de la caché y el botón "Sincronizar ahora".
- **Roles (simulados)**: el *vecino* crea y sigue reportes; el *inspector* además cambia estados y elimina. Se elige en el menú lateral.

## Tecnologías

| Capa | Tecnología |
|---|---|
| Framework híbrido | Ionic 9 + Angular 22 (componentes Standalone) |
| Contenedor nativo | Capacitor 9 (Android) |
| Periféricos | `@capacitor/camera`, `@capacitor/geolocation`, `@capacitor/network`, `@capacitor/haptics` |
| Almacenamiento local | `@capacitor/preferences` |
| Mapa | Leaflet + OpenStreetMap |
| API REST | MockAPI.io |
| Geocodificación inversa | OpenStreetMap Nominatim |
| Tipografías | Space Grotesk, Inter y JetBrains Mono (instaladas con `@fontsource`, funcionan sin internet) |

---

## Requisitos

- **Node.js 18 o superior** (probado con Node 22) y npm.
- **Ionic CLI**: `npm install -g @ionic/cli`
- Para Android: **Android SDK** con un emulador (AVD) configurado y un **JDK** compatible. Se probó en un emulador **Pixel 6 con Android 14 (API 34)**.

> Si `npm install -g` da un error de permisos (`EACCES`) en macOS, se puede usar `npx @ionic/cli` en lugar de `ionic`.

## Cómo levantar el proyecto

### 1. Instalar dependencias

```bash
npm install
```

> La carpeta `node_modules/` no se incluye en la entrega: este comando la reconstruye a partir de `package.json` y `package-lock.json`.

### 2. Ejecutar en el navegador

```bash
ionic serve
```

Se abre en `http://localhost:8100`. Chrome pedirá permiso para la ubicación y la cámara: hay que aceptar. En el navegador, la cámara funciona gracias a `@ionic/pwa-elements`.

### 3. Ejecutar en Android (emulador)

```bash
ionic build              # compila la app web en la carpeta www/
npx cap sync android     # copia www/ y los plugins al proyecto Android
npx cap run android      # elige el emulador con las flechas y Enter

npx cap sync android && npx cap run android # sincroniza y ejecuta en un paso
```

Cada vez que se cambia el código hay que volver a correr `ionic build && npx cap run android`.

Si tienes Android Studio instalado, también puedes abrir el proyecto nativo con `npx cap open android` y presionar ▶️ Run.

### 4. (Opcional) Cargar datos de prueba

```bash
node scripts/seed-reports.mjs
```

Borra los registros de relleno que genera MockAPI y crea **8 reportes realistas** en Colina y Santiago, con distintos estados y categorías. Después, en la app, haz pull-to-refresh en la lista.

---

## APIs y endpoints

### API REST de reportes (MockAPI)

**URL base:** `https://6b25b7c9b0d81f3ce2a12e3e.mockapi.io/api/v1`
(configurada en `src/environments/environment.ts`)

| Método | Endpoint | Para qué |
|---|---|---|
| GET | `/reports` | Listar todos los reportes |
| GET | `/reports/:id` | Ver un reporte |
| POST | `/reports` | Crear un reporte |
| PUT | `/reports/:id` | Cambiar el estado de un reporte |
| DELETE | `/reports/:id` | Eliminar un reporte |

**Ejemplo de reporte (JSON):**

```json
{
  "id": "12",
  "title": "Bache profundo frente al paradero",
  "description": "Bache de unos 40 cm en la pista derecha.",
  "category": "bache",
  "priority": "alta",
  "status": "pendiente",
  "lat": -33.2217,
  "lng": -70.6756,
  "address": "Condominio La Siembra, Colina",
  "photo": "data:image/jpeg;base64,...",
  "createdAt": "2026-12-18T23:40:00.000Z"
}
```

**Valores permitidos:**

| Campo | Valores |
|---|---|
| `category` | `bache`, `luminaria`, `basura`, `senaletica`, `agua` |
| `priority` | `baja`, `media`, `alta` |
| `status` | `pendiente`, `revision`, `resuelto` |

Los valores se guardan sin tildes ni ñ; la app los muestra bien escritos ("Señalética", "En revisión").

### Geocodificación inversa (OpenStreetMap Nominatim)

| Método | Endpoint | Para qué |
|---|---|---|
| GET | `https://nominatim.openstreetmap.org/reverse?lat={lat}&lon={lng}&format=jsonv2&zoom=18&accept-language=es` | Convertir coordenadas en una dirección legible |

No requiere API key.

### Mapa base (OpenStreetMap)

`https://tile.openstreetmap.org/{z}/{x}/{y}.png` · gratuito y sin API key (crédito: © colaboradores de OpenStreetMap).

### Manejo de errores

| Situación | Mensaje que ve el usuario |
|---|---|
| Sin conexión (`status 0`) | "Sin conexión con el servidor." |
| Más de 10 s sin respuesta | "El servidor tardó demasiado en responder." |
| `404` | "El reporte no existe." |
| Otros `4xx` | "La solicitud no es válida." |
| `5xx` | "El servidor tuvo un problema, intenta más tarde." |

---

## Optimización de red

- **Caché local** con `@capacitor/preferences`: al abrir la app se muestra al instante la última lista guardada.
- **Cola offline**: los reportes creados sin internet se guardan en el dispositivo y se envían solos al volver la conexión (`SyncService`).
- **Interceptor HTTP** (`src/app/services/http.interceptor.ts`): timeout de 10 s, 2 reintentos solo en GET y medición de latencia en la consola (`[HTTP] GET ... → 200 (153 ms)`).
- **Debounce** de 300 ms en el buscador.
- **Lazy loading** de cada pantalla.
- **Fotos comprimidas** (calidad 50, máximo 600 px) antes de enviarlas.

---

## Estructura del proyecto

```
src/
├── app/
│   ├── models/
│   │   └── report.model.ts         # Interfaz Report, tipos, etiquetas y utilidades
│   ├── services/
│   │   ├── report-api.service.ts   # CRUD contra MockAPI + manejo de errores HTTP
│   │   ├── report-store.service.ts # Lista compartida de reportes (caché + API)
│   │   ├── geo.service.ts          # Coordenadas → dirección (Nominatim)
│   │   ├── peripherals.service.ts  # Cámara, GPS y vibración, con permisos
│   │   ├── network.service.ts      # Estado de la conexión
│   │   ├── offline-storage.service.ts # Caché y cola local (Preferences)
│   │   ├── sync.service.ts         # Envía la cola al volver internet
│   │   ├── status-actions.service.ts # Cambio de estado (lista, mapa y detalle)
│   │   ├── role.service.ts         # Rol vecino / inspector (simulado)
│   │   ├── report-filter.service.ts # Filtro compartido entre lista y mapa
│   │   ├── toast.service.ts        # Mensajes breves
│   │   └── http.interceptor.ts     # Timeout, reintentos y latencia
│   ├── tabs/                       # Pestañas: Reportes · Mapa · Resumen
│   ├── reportes/                   # Lista con buscador y filtros
│   ├── mapa/                       # Mapa con pines por estado
│   ├── resumen/                    # Estadísticas
│   ├── nuevo/                      # Formulario de nuevo reporte
│   ├── reporte-detalle/            # Detalle (/reporte/:id)
│   └── utils/time-ago.ts           # "hace 2 h", saludo según la hora
├── theme/variables.scss            # Paleta e identidad visual "Mapa Cívico"
├── environments/                   # URL de la API
└── global.scss                     # Estilos globales y tipografías
scripts/seed-reports.mjs            # Datos de prueba para MockAPI
android/                            # Proyecto nativo generado por Capacitor
```

## Permisos de Android

Declarados en `android/app/src/main/AndroidManifest.xml`:

| Permiso | Para qué |
|---|---|
| `INTERNET` | MockAPI, Nominatim y el mapa |
| `ACCESS_NETWORK_STATE` | Saber si hay conexión |
| `ACCESS_COARSE_LOCATION` / `ACCESS_FINE_LOCATION` | GPS |
| `CAMERA` | Tomar la foto del reporte |
| `VIBRATE` | Vibración al guardar |

La cámara y el GPS están marcados como `required="false"`: la app se puede instalar en equipos sin ellos y, si falta alguno, avisa en vez de cerrarse. Los permisos se piden en el momento de usarlos (`checkPermissions()` → `requestPermissions()`).

## Cómo probarla en el emulador

- **Ubicación:** en la barra lateral del emulador, **⋯ → Location**, busca un lugar y presiona **Set Location**. Luego, en el formulario, toca el botón ⌖ para actualizar.
- **Cámara:** el emulador muestra una escena virtual 3D en lugar de una cámara real.
- **Sin conexión:** activa el **modo avión**. El indicador cambia a "Sin conexión", y los reportes que crees quedan en la cola hasta que vuelva la señal.
- **Modo offline en el navegador:** Chrome DevTools (Cmd + Option + I) → pestaña **Network** → cambiar "No throttling" por **Offline**.
- **Roles:** abre el menú lateral (☰) y elige **Vecino** o **Inspector**.

## Pruebas unitarias

El proyecto incluye pruebas unitarias automatizadas que comprueban la lógica crítica de GeoReporte sin depender de internet, de MockAPI, del emulador ni de un dispositivo.

### Framework y requisitos

- **Vitest**, ejecutado con el runner oficial de Angular (`ng test`, builder `@angular/build:unit-test`) sobre **jsdom**.
- Node.js y las dependencias instaladas con `npm install`.
- Para el reporte de cobertura se usa `@vitest/coverage-v8` (dependencia de desarrollo).

### Comandos

```bash
npm run test:unit       # ejecuta todas las pruebas una vez y termina
npm run test:coverage   # ejecuta las pruebas y genera el reporte de cobertura
npm run test:unit:watch # modo observación, se repiten al guardar cambios
```

### Qué se prueba

| Archivo de prueba | Qué comprueba |
|---|---|
| `reportes/reportes.page.spec.ts` | Filtro por estado, búsqueda por título y dirección (sin importar mayúsculas), combinación de búsqueda y filtro, reportes sin dirección, resultados vacíos y filtro compartido con el mapa. |
| `nuevo/nuevo.page.spec.ts` | Validaciones del formulario, rechazo de datos inválidos, envío de un reporte válido, estado de "guardando", limpieza tras guardar, guardado sin conexión y errores de cámara o GPS. |
| `services/report-api.service.spec.ts` | GET, POST, PUT y DELETE contra `/reports` (método, endpoint y cuerpo) y traducción de errores 400, 404, 500, sin conexión y timeout. |
| `services/http.interceptor.spec.ts` | Cabecera `Accept`, registro de latencia, 2 reintentos solo en GET, ningún reintento en POST y timeout de 10 segundos. |
| `services/offline-storage.service.spec.ts` | Caché de reportes, fecha de la caché, cola de pendientes, almacenamiento vacío y datos dañados. |
| `services/sync.service.spec.ts` | Sin sincronización mientras no hay conexión, envío automático al volver internet, cola vacía, errores parciales, envíos simultáneos sin duplicados y búsqueda de la dirección faltante. |
| `services/report-store.service.spec.ts` | Caché primero y datos frescos después, errores con y sin caché, cambio de estado y eliminación compartidos entre pantallas y recarga tras sincronizar. |
| `services/peripherals.service.spec.ts` | Permisos de cámara concedidos y rechazados, cancelación, calidad 50 y máximo 600 × 600 px, coordenadas GPS, permiso de ubicación rechazado, error o timeout del GPS y vibración. |
| `services/geo.service.spec.ts` | Parámetros enviados a Nominatim, dirección completa, sin calle, nombre del lugar, respuestas incompletas y errores del servicio. |
| `services/network.service.spec.ts` | Estado inicial con y sin conexión, cambios de conexión y actualización de las señales que dependen de ella. |

### Uso de mocks

- **HTTP:** `HttpTestingController` de Angular intercepta las peticiones; nunca se llama a MockAPI ni a Nominatim.
- **Plugins de Capacitor:** cámara, geolocalización, vibración, red y Preferences se reemplazan con `vi.mock`, así que las pruebas no necesitan hardware.
- **Servicios:** las páginas reciben versiones simuladas de sus servicios mediante los `providers` de `TestBed`.
- **Tiempo:** el timeout y los reintentos se prueban con temporizadores simulados (`vi.useFakeTimers()`), sin esperas reales.
- Los datos de prueba están en `src/app/testing/report.fixtures.ts` y son ficticios.

### Reporte de cobertura

`npm run test:coverage` muestra en la terminal una tabla con el porcentaje de **sentencias (Stmts), ramas (Branch), funciones (Funcs) y líneas (Lines)** de cada archivo, y genera un reporte HTML en `coverage/`. Para verlo, abre el archivo `index.html` que queda dentro de esa carpeta en el navegador. La carpeta `coverage/` está excluida en `.gitignore`.

## Limitaciones conocidas

- **Roles simulados:** el modo vecino / inspector solo cambia lo que se muestra en la app. MockAPI no tiene usuarios ni permisos; una restricción real necesitaría autenticación en un backend (por ejemplo, Firebase Authentication con reglas de seguridad).
- **Fotos en base64:** sirven para la demostración; en producción convendría subirlas a un almacenamiento de archivos y guardar solo la URL.
- **Mapa sin conexión:** sin internet no cargan las calles, aunque sí los pines.

## Entrega limpia

El archivo comprimido **no incluye** `node_modules/`, `.angular/`, `www/`, `dist/`, `android/.gradle/` ni `android/app/build/`. Se reconstruyen con `npm install` e `ionic build`.
