# Diagnóstico y mejoras de detección, tracking y cruce (rama `antigravity/core-detection-improvement`)

> Registro histórico de esa iteración. El envío remoto a AWS y la alerta tras dos detecciones en exterior se incorporaron posteriormente; sus limitaciones finales no describen el estado actual. Los porcentajes mostrados por el modelo son puntuaciones de confianza, no una tasa de acierto medida. Consultar el [README](../README.md) para el funcionamiento vigente.

## 1. Hallazgos del diagnóstico

Al revisar el código fuente de `master` (0.1.7) y contrastarlo con los cuatro síntomas reportados en teléfonos (Huawei Mate 50 Pro y Samsung A56):

1. **Cruces omitidos por borrado de estado en frames perdidos (`src/crossing.ts`)**:
   - `CentroidTracker` conservaba un track hasta `maxMissedFrames = 2` cuando el detector omitía un cuadro.
   - Sin embargo, `CrossingDetector.evaluate()` ejecutaba `this.trackStates.delete(track.id)` en cuanto `track.missedFrames > 0`.
   - En consecuencia, si COCO-SSD fallaba **un solo cuadro** mientras el perro cruzaba la línea (muy frecuente por desenfoque de movimiento), el historial de `committedSide = 'interior'` se borraba y, al reaparecer en el exterior, el perro se inicializaba como nacido en el exterior sin emitir `dog_exit`.

2. **Pérdida de seguimiento durante movimientos rápidos (`src/tracker.ts`)**:
   - La asociación usaba únicamente distancia euclidiana al último centroide observado (`maxNormalizedDistance = 0.22`) sin predicción de movimiento ni IoU de cajas.
   - Si un perro rápido perdía 1 cuadro, el umbral ampliado (`0.4`) dejaba de aplicarse (`missedFrames !== 0`), rompiendo el ID (`dog-1` → `dog-2`) y perdiendo tanto salidas como retornos.
   - `maxMissedFrames = 2` era demasiado corto a 5–10 img/s.

3. **Reconocimiento intermitente (`src/detector.worker.ts`, `src/tracker.ts`)**:
   - El umbral único de `0.35` en `model.detect` y en el tracker descartaba detecciones válidas (`0.20–0.34`) durante desenfoque o ángulos parciales.
   - Solo estaba disponible `lite_mobilenet_v2` a máximo 320 px, lo que en cámaras 16:9 reducía la resolución vertical a 180 px.

4. **Rendimiento y transferencia de cuadros (`src/detector.ts`, `src/detector.worker.ts`, `src/main.ts`)**:
   - Cada cuadro ejecutaba `ctx.drawImage` + `ctx.getImageData` síncrono en el hilo principal antes de transferir `ArrayBuffer` al Worker.
   - El selector arrancaba en `wasm` monohilo incluso en teléfonos con GPU WebGL2 capaz de ejecutar inferencia más rápida en Worker con `OffscreenCanvas`, y no había calentamiento previo (`warmup`), provocando un pico de latencia en el primer cuadro.
   - En `src/main.ts`, si un perro salía (`alarmTracks.add('dog-1')`), salía de cuadro y regresaba con otro ID (`dog-2`), la alarma no se silenciaba automáticamente al confirmar entrada.

## 2. Cambios realizados

- **`src/crossing.ts`**:
  - Se conserva `trackStates` cuando `track.missedFrames > 0` mientras el track siga activo en `activeTracks`; solo se elimina cuando el tracker descarta el track definitivamente.
  - La banda `neutral` de histéresis ya no reinicia el contador `interiorFrames` durante la confirmación de retorno (solo se reinicia al pasar a `exterior`).

- **`src/tracker.ts`**:
  - **Predicción de velocidad (EMA)** e **IoU de cajas**: asocia contra el centroide predicho y combina distancia normalizada con IoU (`MIN_IOU_ASSOCIATION = 0.25`) para tolerar saltos rápidos y recortes de caja en bordes.
  - **Histéresis de confianza dual**: requiere `minScore = 0.35` para iniciar un track nuevo, pero permite `continueMinScore = 0.20` para sostener un track ya existente durante desenfoque u oclusión parcial.
  - `maxMissedFrames` ampliado de `2` a `4`.

- **`src/detector-protocol.ts`, `src/detector.ts`, `src/detector.worker.ts`**:
  - Ruta de transferencia `ImageBitmap` sin copia (`createImageBitmap` → `tf.browser.fromPixels` en Worker + `bitmap.close()` + `tensor.dispose()`), manteniendo `ImageData` como respaldo automático.
  - Modo `auto` (GPU WebGL2 en `OffscreenCanvas` con prueba real de ejecución + respaldo automático a WASM SIMD) y calentamiento (`warmupModel`) durante `load()`.
  - Resolución de entrada adaptativa (`384 px` en WebGL, `320 px` en WASM) y umbral de Worker en `0.20` para alimentar la histéresis del tracker.
  - Soporte opcional para modelo `mobilenet_v2` ("Preciso") además de `lite_mobilenet_v2` ("Rápido").

- **`src/main.ts`, `index.html`**:
  - Selector de backend con `auto` por defecto (manteniendo `?backend=cpu` → `wasm` y `?backend=webgl` por compatibilidad) y selector de modelo (`lite_mobilenet_v2` / `mobilenet_v2`).
  - Limpieza de `alarmTracks` obsoletos cuando se confirma un retorno al interior y no quedan tracks activos en el exterior.

## 3. Mejoras adicionales tras pruebas físicas (Huawei Mate 50 Pro y Samsung A56)

- **Modelo predeterminado `mobilenet_v2` ("Preciso")**: al revisar grabaciones reales en `recordings/`, `lite_mobilenet_v2` perdía al perro cuando salía de espaldas hacia el contraluz exterior. `mobilenet_v2` mejora sustancialmente la detección a costa de ~96 ms en escritorio (WebGL).
- **Continuidad ante confusión momentánea de clase (`src/tracker.ts`)**: nunca se inicia un track con `cat` ni `person`, pero un track de `dog` ya establecido (`framesSeen >= 2`) puede sostenerse si COCO-SSD parpadea brevemente a otro cuadrúpedo (`cat`, `bear`, `sheep`, `cow`, `horse`) al cruzar la puerta.
- **Captura `1280×720` y recorte ROI centrado en la línea (`src/camera.ts`, `src/detector.ts`, `index.html`)**: evita modos `480p` con más ruido en Android (observado en Samsung A56) y enfoca los `300×300` internos del modelo alrededor de la línea `A–B`, manteniendo la opción `Imagen completa`.
- **Diagnóstico en pantalla (`src/crossing.ts`, `src/main.ts`)**: margen de `0.03` en extremos de segmento e indicador en barra de estado cuando un cruce queda fuera del segmento `A–B`, en supresión o sin paso previo por `INTERIOR`.

## 4. Verificación ejecutada

- `npm test`: **31 pruebas aprobadas** en 4 archivos (`tests/alarm.test.ts`, `tests/detector.test.ts`, `tests/crossing.test.ts`, `tests/lifecycle.test.ts`).
- `npm run typecheck` y `npm run build`: sin errores (`dist/` generado correctamente).
- Verificación en navegador real (Chrome headless con Playwright sobre `vite preview` y cámara sintética de canvas):
  - Modo `auto`: resolvió a `WEBGL` en Worker, **17.5 img/s** (50 ms) con `lite_mobilenet_v2` y **9.2 img/s** (96 ms) con `mobilenet_v2`, 0 errores.
  - Modo `wasm`: resolvió a `WASM` en Worker, **10.0 img/s** (90 ms), 0 errores.
- **Validación física reportada por el usuario**:
  - **Huawei Mate 50 Pro**: funcionamiento confirmado tras actualizar caché a `Prueba 0.2.0` (`Automático (GPU → WASM)` + `Preciso (MobileNet V2)`).
  - **Samsung A56**: con `720p` + recorte ROI (`8qwe047yg0`), mejoró notablemente la captación (`78%–88%`), disparó alarma al salir (`dog-6`, `dog-7`) y silenció/rearmó al regresar.

## 5. Limitaciones pendientes

- En escenarios con fuerte contraluz o cuando el perro permanece oculto/sin detección en `INTERIOR` hasta aparecer ya sobre la línea, no se inventa una salida sin observación previa en `INTERIOR`.
- No se implementó persistencia ni envío remoto a AWS en esta iteración (el flujo mantiene `window.brotherPet.onExitEvent` y registro local en memoria).
