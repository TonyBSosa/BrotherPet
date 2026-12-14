# Prueba del Huawei · 14 diciembre 2026

## Reportado por Tony en el dispositivo real

- La cámara abre, el botón de prueba reproduce sonido y se configura la línea.
- El detector reconoce al perro y una salida produce alarma.
- Al principio informó que las siguientes salidas no sonaban; después confirmó otra salida detectada. Causa de los cruces no alertados sin confirmar: aún falta observar contador, estado, continuidad de tracking y tiempo entre salidas.
- El aviso original era demasiado breve y suave.

## Actualización 0.1.1

- Ocho pulsos alternados durante unos 3.9 segundos; silencio manual sin detener vigilancia. Volumen del sistema sin modificar.
- Estado visible por track: interior listo, espera de supresión, exterior esperando retorno o ausencia de perro.
- Silencio al detener vigilancia u ocultar página.
- Mantiene protección de cinco segundos y requiere observar interior antes de cada salida. No genera alertas de entrada.
- 12 pruebas unitarias, TypeScript y build aprobados. El audio automatizado usa un AudioContext simulado; intensidad y reproducción real siguen pendientes de prueba.
- Publicado en preview: deployment 82j35mw2km, https://preview-fg6i--brotherpet.amplify.app.

Pendiente: recargar hasta ver Prueba 0.1.1, probar alarma y silencio, y observar varios ciclos interior/salida con separación superior a cinco segundos. Registrar contador y mensajes si vuelve a omitir cruces. No se ha resuelto ni reproducido el fallo original en el dispositivo.

## Actualización 0.1.2: cruces rápidos

Tony informó otra salida sin registro. Sin valores de latencia ni observaciones de recuadro/estado no puede atribuirse la causa del caso real.

Se reprodujo por prueba sintética un fallo del algoritmo: un perro establecido con salto normalizado de 0.32 cambia de ID con la asociación original de 0.22, perdiendo el evento. Corregido mediante tolerancia de 0.4 solo cuando existe un único perro seguido continuamente y ya observado al menos dos veces. No se aplica a un perro recién aparecido, a detecciones perdidas ni a varios perros. La asociación sigue siendo una heurística de posición; no identifica individuos y puede asociar incorrectamente animales similares.

El detector ahora recibe explícitamente umbral 0.35, consistente con el tracker; antes el modelo descartaba por debajo de su valor implícito 0.5. Este ajuste puede aumentar falsos positivos y necesita medición real.

La cámara solicita resolución ideal 640×480 para reducir costo de captura. Se muestra frecuencia efectiva de imágenes analizadas con aviso por debajo de 4/s (umbral diagnóstico, no garantía). La UI explica que se evalúa el centro amarillo de la caja y la intersección del segmento A–B.

TypeScript, 14 pruebas y build aprobados. La prueba de salto reproduce únicamente detecciones sintéticas, no precisión de COCO-SSD con perros corriendo ni desenfoque de movimiento.

Validación pendiente: anotar backend, latencia, frecuencia de análisis, luz y recorrido; ejecutar cinco salidas normales y cinco rápidas, con retorno visible y separación superior a cinco segundos. Anotar aciertos sobre intentos y falsos positivos. No afirmar confiabilidad para salidas rápidas hasta medirla en el Huawei. No es posible garantizar detectar un paso que ocurra completamente entre dos imágenes analizadas.

## Actualización 0.1.3: inicio del análisis

Tony informa que no detecta salidas tras las actualizaciones. Causa real en Huawei aún pendiente de confirmación.

Se reprodujo un bloqueo del inicio: ocultar y mostrar la página durante la carga del modelo invalidaba la sesión de inicialización y cambiaba la vigilancia a detenida; al terminar la carga no se programaban inferencias. La prueba de integración del controlador real, con DOM/cámara/modelo simulados, falló antes de corregir y pasó después.

Ahora volver durante la inicialización conserva su sesión y muestra «Esperando modelo». Al finalizar se calcula el estado a partir de disponibilidad del modelo y visibilidad real, iniciando el bucle cuando corresponde. Se muestra contador acumulado de imágenes analizadas para comprobar actividad antes de otra prueba física.

TypeScript, 15 pruebas y build aprobados. Esta prueba no comprueba reconocimiento de perros por el modelo real ni atribuye el fallo reportado al cambio de visibilidad sin evidencia del dispositivo.

## Actualización 0.1.4: detectar congelamiento

Tony confirma estado Activa, contador sin aumentar y recuadro verde visible en ocasiones. Esto sugiere falta de avance del análisis; el último overlay puede permanecer dibujado y no prueba inferencia continua. Causa concreta aún sin diagnóstico del dispositivo.

Se envolvió el ciclo completo con manejo de excepciones (antes solo se atrapaban errores de detector). Un monitor marca «Sin avance» después de diez segundos sin completar una imagen, indica la etapa y borra cajas antiguas. Es un umbral de diagnóstico; no significa que pueda vigilar durante una inferencia lenta. No se relanza CPU en paralelo con una inferencia GPU pendiente.

La UI permite recargar con `?backend=cpu` para comparar ese backend desde una página nueva. Prueba requerida: anotar si el contador aumenta con CPU y si aparece error o etapa atascada. No repetir cruces hasta comprobar análisis continuo.

16 pruebas aprobadas: el controlador real con dependencias simuladas procesa seis imágenes consecutivas, informa error de dibujo y marca una inferencia pendiente como Sin avance sin procesar su resultado tarde. TypeScript y build aprobados. Las pruebas simuladas no determinan el origen del congelamiento en el Huawei.
