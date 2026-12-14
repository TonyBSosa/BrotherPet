# Herramientas y validación de brotherPet

Investigación: 14 de diciembre de 2026. Alcance: seleccionar herramientas útiles, sin instalar dependencias ni cambiar el detector durante esta investigación.

## Diagnóstico del proceso

Tenemos Kiro (spec real), Antigravity (implementación inicial), Codex, Node/npm, Git, TypeScript, Vitest y AWS Amplify Gen 3 con sesión brotherpet. Faltaba una validación del flujo completo en navegador con medios reales o un video reproducible. Las pruebas con detector/DOM simulados verifican lógica, pero no precisión, audio físico, GPU móvil ni manipulación táctil.

No hay Playwright/Puppeteer en node_modules ni adb en PATH según la inspección. El catálogo oficial de skills se consultó por API porque el comando python disponible es el alias de Microsoft Store, sin intérprete utilizable. No hace falta instalar Python para adoptar Playwright CLI.

## Selección recomendada

1. **Playwright CLI + una skill playwright:** primera incorporación. Navegador real, consola, red, capturas y trazas. Usar una sesión y salidas breves, adjuntar detalle solo cuando falle. No instalar simultáneamente CLI, MCP e interactive para la misma tarea.
   - https://github.com/microsoft/playwright-cli
   - https://github.com/openai/skills/tree/main/skills/.curated/playwright
   - Alternativa con skill de Microsoft: https://github.com/microsoft/playwright-cli/tree/main/skills/playwright-cli
   - La skill OpenAI incluye wrapper shell; en Windows evaluar CLI nativa vía npx, sin depender de bash ni instalar herramientas de sistema innecesarias.
2. **Chrome DevTools remoto por USB:** diagnóstico del Samsung real y, si el navegador lo permite, del Huawei. Requiere que Tony conecte el dispositivo y autorice depuración USB. Permite inspeccionar errores y rendimiento del navegador real; no pedir claves AWS.
   - https://developer.chrome.com/docs/devtools/remote-debugging
   - Automatización Android con Playwright es experimental y requiere ADB y Chrome compatible: https://playwright.dev/docs/api/class-android
3. **TensorFlow.js WASM:** candidato condicionado a medir carga, kernels compatibles, latencia y estabilidad con COCO-SSD en ambos teléfonos. No incorporarlo como supuesto arreglo. La CPU JavaScript es una alternativa diagnóstica y puede bloquear la UI; no asumir que será el modo de producción.
   - https://www.tensorflow.org/js/guide/platform_environment
   - https://github.com/tensorflow/tfjs/tree/master/tfjs-backend-wasm

Skills ya disponibles suficientes para la integración AWS: aws-amplify, aws-serverless, aws-iam, aws-security y aws-billing-and-cost-management. Cargar solo la necesaria para cada tarea.

No recomiendo añadir más generadores de aplicaciones, cambiar de hosting, entrenar un modelo, incorporar frameworks pesados ni instalar un catálogo entero. El directorio de plugins devolvió opciones genéricas pero ninguna necesaria frente al CLI local; no se recomienda otro plugin.

## Cambios funcionales que requieren validación

- Acordar e implementar salida → alarma → entrada confirmada silenciosa → silenciar alarma actual y habilitar siguiente salida. Ahora el audio tiene duración fija por evento y las entradas no son eventos del historial. No presentar esto como resuelto.
- Separar anti-oscilación del rearme tras retorno real; no omitir salidas legítimas solo por un temporizador sin explicarlo.
- Mejorar configuración móvil: modo explícito de editar línea, tocar A y después B como alternativa al arrastre, zonas táctiles grandes en píxeles CSS, confirmación de línea y evitar cambios accidentales al vigilar.
- Video local de prueba: reproducir el mismo recorrido con el modelo real y comparar salidas esperadas frente a registradas. No entrena el modelo, no sube video y evita repetir recorridos del perro para depurar software.

## Puerta antes de publicar otro cambio

1. Reproducir fallo con pasos y versión exactos. Registrar avance de imágenes y consola.
2. Prueba del ciclo completo en navegador, sin sustituir el detector en la prueba que evalúa reconocimiento. Usar el mismo video para comparar antes/después.
3. Verificar tres ciclos salida/retorno/salida, silencio al retorno conforme al comportamiento acordado y ausencia de falsos eventos ante persona o perro quieto.
4. Verificar edición con toques, arrastre, scroll, rotación y controles de audio a tamaño móvil. La emulación no demuestra rendimiento del A56/Huawei.
5. Ejecutar checks locales pertinentes y publicar una vez, conservando deployment ID y evidencia. Verificar el JavaScript desplegado cuando haya duda de versión.
6. Prueba física breve: cámara, sonido, tacto y algunos cruces rápidos, con aciertos/total, latencia y frecuencia documentados. No afirmar prevención garantizada de escapes.

## Ahorro de tokens

- Un documento de estado breve y un responsable por archivo/bloque.
- Antigravity puede recibir solo el encargo de controles táctiles; Codex conserva estado/seguimiento e integración. No iniciar delegación automática sin tarea definida.
- Kiro revisa requisitos y criterios de aceptación reales; no regenerar toda la spec por cada cambio.
- Primero reproducir localmente y ejecutar scripts; enviar a la IA el resumen de fallos, no todos los logs o árboles de herramientas.
- Una herramienta de navegador, una sesión, versiones fijadas y paquetes de origen oficial.

## Alineación del hackatón

La página oficial pide elegir una vertical y construir con ayuda de Kiro: https://codigofacilito.com/aws/hackathon. brotherPet mantiene su aportación real de Kiro y hosting AWS. Registrar fuentes, versiones, licencias y trabajo propio. Las herramientas de prueba son auxiliares; no se ha verificado una regla pública adicional que apruebe explícitamente cada IA externa ni todos los términos del formulario. No importar reglas de hackatones distintos.

## Estado de esta investigación

No se instalaron skills, paquetes de navegador ni backend WASM. No se modificó el código funcional ni se desplegó durante esta investigación. Persisten el fallo de rearmado y la dificultad táctil reportados por Tony.

Actualización posterior: al continuar con implementación se instaló @playwright/cli local, se corrigió retorno/tacto y se ejecutaron pruebas de navegador. Ver QA-0.1.5.md para separar resultados comprobados y pendientes. No se instaló una skill global ni WASM.
