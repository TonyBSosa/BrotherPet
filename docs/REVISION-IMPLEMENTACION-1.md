# Revisión de integración del flujo local

14 de diciembre de 2026. Revisado por Codex sobre archivos creados por Antigravity y especificación de Kiro.

## Correcciones

- Invalidar el lado anterior al perder una detección, incluso cuando el tracker conserva temporalmente su ID. Evita inferir un cruce no observado al recuperar el perro.
- Capturar errores de inferencia y detener vigilancia con aviso visible.
- Evitar solicitudes de cámara simultáneas durante inicio y cambios de backend durante vigilancia.
- Descartar resultados de inferencia de una sesión anterior tras detener/reiniciar o volver de una pestaña oculta.
- Liberar el stream si falla la reproducción del video.
- Mostrar vigilancia detenida si no carga el modelo.
- Corregir dos pruebas negativas para que mantengan el mismo ID durante el cruce: antes el salto excedía el umbral de asociación, por lo que no comprobaban realmente dirección y segmento.
- Añadir regresión para pérdida de detección usando parámetros por defecto.

## Verificación local

- npm run typecheck: aprobado.
- npm test: 8/8 aprobadas.
- npm run build: aprobado. Vite avisa de un bundle de ~1.88 MB sin comprimir (~303 kB gzip); no bloquea la compilación.

No se ha validado la interfaz en navegador, cámara real, audio real ni Huawei. Los resultados automatizados no prueban precisión del modelo. Supresión y asociación por distancia necesitan pruebas reales y pueden fallar ante múltiples perros u oclusiones.

## Siguiente paso

Hosting HTTPS de prueba, validación en Huawei y luego integración de eventos y receptor con AWS. No hay avisos remotos todavía.
