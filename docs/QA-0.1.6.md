# Rendimiento 0.1.6: WASM y Web Worker

14 diciembre 2026. Tony reporta lag severo y detección no fiable, especialmente en Samsung A56. El enlace anterior de diagnóstico forzaba CPU JavaScript. Esto podía bloquear la interfaz porque el modelo se ejecutaba en el hilo principal. No se atribuye todo el fallo de reconocimiento a rendimiento sin medir el teléfono.

## Cambio

- Inferencia y postprocesamiento en un Web Worker local, separado de controles, video y audio.
- Backend WASM oficial de TensorFlow.js 4.22.0, mismo COCO-SSD preentrenado. WASM en un hilo para funcionar sin cambiar headers de aislamiento.
- Binarios WASM servidos por nuestro hosting y versionados por Vite. Los pesos del modelo siguen descargándose de su origen externo.
- Transferencia local de una imagen reducida a máximo 320 px por lado largo; cajas reescaladas al tamaño real del video. No se envían imágenes por red.
- WASM es el modo inicial. WebGL queda opcional con fallback a WASM; CPU queda explícito como diagnóstico lento, también dentro del Worker. Un enlace que aún contenga backend=cpu seguirá solicitando CPU: usar el nuevo enlace backend=wasm.
- Cancelar una inferencia pendiente termina su Worker; no ejecuta una segunda inferencia simultánea para intentar recuperar un trabajo atascado.
- No se tocaron estilos ni archivos asignados a Antigravity/Kiro.

## Validación

- TypeScript aprobado; 19 pruebas aprobadas, incluyendo escala de coordenadas y cancelación de inferencia.
- Build de producción aprobado; JavaScript principal ~26.42 kB sin comprimir, modelo/motor ~2.11 MB en Worker y binarios WASM separados.
- Navegador real, modelo real, fuente de cámara sintética, WASM en desarrollo: 20 imágenes, 9.4 imágenes/s al tomar muestra; heartbeat de interfaz a 50 ms: p95 62 ms, máximo 127 ms; sin excepciones.
- Mismo ensayo sobre build de producción en localhost: 20 imágenes, 8.8 imágenes/s al tomar muestra; heartbeat p95 55 ms, máximo 99 ms; sin excepciones.
- Ensayo sobre URL exacta desplegada en AWS: 20 imágenes, 7.7 imágenes/s al tomar muestra; heartbeat p95 55 ms, máximo 99 ms; sin excepciones. Worker y WASM cargaron correctamente desde el hosting.
- Flujo móvil emulado con detecciones controladas: 3 salidas, retornos con silencio, 25 imágenes, sin desbordamiento ni errores. No evalúa reconocimiento.

Comparación orientativa: el ensayo anterior de CPU en hilo principal observó ~0.4 imágenes/s en ese entorno. No es benchmark controlado ni representa el rendimiento de un teléfono; tampoco garantiza detectar cruces rápidos.

## Pendientes

Medir en Huawei y Samsung: fluidez al tocar controles, avance continuo del contador, WASM visible, latencia y salidas acertadas/intentadas. La precisión con perro real y en carrera no se ha validado. Los umbrales de tracking/retorno no cambiaron en esta actualización.

Referencia de compatibilidad y configuración WASM: https://github.com/tensorflow/tfjs/tree/master/tfjs-backend-wasm

Despliegue preview: wgr2wfrhsc. URL exclusiva: https://wgr2wfrhsc--brotherpet.amplify.app/?backend=wasm. La prueba física en ambos teléfonos queda pendiente.
