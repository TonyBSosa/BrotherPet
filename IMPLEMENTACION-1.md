# IMPLEMENTACION-1 · Flujo local de brotherPet

Implementación local del Flujo 1 (`cámara → detección local → cruce de línea → alarma local`) conforme a `docs/SPEC-FLUJO-1.md` y `docs/ENCARGO-IMPLEMENTACION-1.md`.

## 1. Registro del modelo y dependencias

Antes de incorporar el modelo se verificaron versiones, fuente, licencia y tamaño de descarga de pesos:

| Artefacto | Versión | Fuente | Licencia | Tamaño verificado |
|-----------|---------|--------|----------|-------------------|
| `@tensorflow/tfjs` | `4.22.0` | npm / `https://github.com/tensorflow/tfjs` | `Apache-2.0` | Paquete npm |
| `@tensorflow-models/coco-ssd` | `2.2.3` | npm / `https://github.com/tensorflow/tfjs-models` | `Apache-2.0` | Paquete npm |
| Pesos COCO-SSD `lite_mobilenet_v2` | `ssdlite_mobilenet_v2` | `https://storage.googleapis.com/tfjs-models/savedmodel/ssdlite_mobilenet_v2/` | `Apache-2.0` (`tensorflow/tfjs-models`) | **18,561,843 bytes** (~17.7 MiB / 18.56 MB) en 6 archivos: `model.json` (527,315 B), `group1-shard1of5`..`4of5` (4 × 4,194,304 B) y `group1-shard5of5` (1,257,312 B) |

- Clases: incluye `dog` (solo `dog` se usa para tracking y evaluación de cruce).
- Backend de inferencia: intenta `webgl` y cae de forma visible a `cpu` si WebGL no inicializa. También permite cambiar manualmente en la interfaz.
- Privacidad: toda la inferencia ocurre en el navegador del dispositivo; no se graban ni transmiten fotogramas o video.

## 2. Estructura implementada

- `index.html`, `src/styles.css`, `src/main.ts`: interfaz sencilla sin framework, botón único de inicio/detención, indicadores de estado (cámara, detector, vigilancia, audio), métricas de tiempo de carga e inferencia, selector de backend, ajuste de supresión (5 s por defecto), prueba de alarma y listado de eventos en RAM.
- `src/camera.ts`: acceso a cámara trasera (`facingMode: { exact: 'environment' }`) con respaldo visible a cámara frontal/alternativa y liberación de `MediaStreamTrack`s al detener.
- `src/detector.ts`: carga de COCO-SSD `lite_mobilenet_v2`, fallback WebGL → CPU, guardia contra inferencias simultáneas y medición de latencia.
- `src/tracker.ts`: asociación uno a uno por distancia euclidiana de centroides en coordenadas normalizadas `[0, 1]`, filtrando exclusivamente la clase `dog` y descartando IDs perdidos sin reasignarlos.
- `src/crossing.ts`: clasificación de lado respecto a la línea con banda de histéresis (`0.025`), verificación de intersección exacta con el segmento configurado (no su prolongación infinita) y supresión de duplicados por `trackId` (5 s ajustable).
- `src/overlay.ts`: canvas superpuesto 1:1 sobre el `<video>` sin desajuste de coordenadas (`width: 100%; height: auto` + `canvas.width/height = videoWidth/videoHeight`), dibujo de línea interactiva (puntos A/B), flecha de lado `EXTERIOR` y cuadros delimitadores.
- `src/alarm.ts`: `AudioContext` desbloqueado dentro del gesto del usuario y botón `Probar alarma`.
- `src/eventLog.ts`: registro en memoria y entrega al contrato provisional `window.brotherPet.onExitEvent(event)`.
- `tests/crossing.test.ts`: pruebas unitarias de la lógica pura de tracking y cruce.

## 3. Comandos locales

```bash
npm install
npm run dev
npm run typecheck
npm test
npm run build
```

## 4. Pendientes de prueba en Huawei Mate 50 Pro (HTTPS)

Las pruebas unitarias, compilación TypeScript y build de producción se ejecutaron en escritorio; **no** se declara probado el dispositivo real. Pendiente cuando exista hosting HTTPS:

1. Abrir la URL HTTPS en el navegador Chromium del Huawei Mate 50 Pro y comprobar acceso a cámara trasera por defecto.
2. Verificar desbloqueo de audio al pulsar `Iniciar vigilancia` y sonido real con `Probar alarma`.
3. Medir tiempo real de carga de `lite_mobilenet_v2` y latencia por fotograma en WebGL (y en CPU si aplica).
4. Ejecutar las 5 pruebas de integración de `docs/SPEC-FLUJO-1.md` (T-10): persona sin perro, perro dentro sin cruzar, perro saliendo, perro entrando y cruce doble rápido.
5. Verificar comportamiento al ocultar la pestaña o bloquear la pantalla (pausa visible de vigilancia).
