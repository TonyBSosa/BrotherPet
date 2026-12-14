# Validación de la versión 0.1.5

14 de diciembre de 2026. Cambios: retorno confirmado con dos detecciones interiores, silencio de alarma para el track retornado, rearme inmediato tras confirmar y configuración de línea con dos toques.

## Herramientas

- @playwright/cli 0.1.26 como dependencia de desarrollo local (Apache-2.0).
- Vitest actualizado a 4.1.12 por avisos de seguridad; npm install final reportó cero vulnerabilidades. No se usó audit fix --force.
- No se instaló un MCP adicional ni una skill global. Se usaron CLI y documentación oficial.

## Pruebas ejecutadas

1. TypeScript sin errores y 17 pruebas unitarias/integración con componentes simulados aprobadas.
2. Navegador real, modelo COCO-SSD real, backend CPU y cámara sintética de canvas: 6 imágenes analizadas, detector listo, vigilancia activa y sin excepciones. Frecuencia observada al capturar resultado: ~0.4/s en ese entorno de escritorio. No es una medición del Huawei, ni valida rapidez suficiente ni reconocimiento de un perro real.
3. Navegador con viewport 393×852, tacto y detecciones controladas: dos toques A/B, tres salidas, retorno que detiene osciladores pendientes, nueva salida antes de cinco segundos y sin desbordamiento horizontal. Resultado: 3 eventos, 25 imágenes, 24 pulsos iniciados, sin errores de consola.
4. Captura local de esa prueba: output/playwright/mobile-flow.png. No es una imagen de mascota ni cámara física.

## Repetir

Iniciar `npm run dev -- --host 127.0.0.1` y una sesión:

```sh
npx --no-install playwright-cli -s=brotherpet open http://127.0.0.1:5173
npx --no-install playwright-cli -s=brotherpet run-code --filename scripts/qa-browser-model.js
npx --no-install playwright-cli -s=brotherpet run-code --filename scripts/qa-mobile-flow.js
npx --no-install playwright-cli -s=brotherpet close
```

La primera prueba sustituye solo la cámara por canvas, manteniendo el modelo real. La segunda usa un contexto aislado y sustituye cámara y detecciones para evaluar el controlador, la geometría, el audio y la interfaz. No confundir sus resultados.

## Pendientes y límites

Publicado en Amplify preview: deployment h5t1py6e14; URL exclusiva https://h5t1py6e14--brotherpet.amplify.app. HTTP 200 y marca Prueba 0.1.5 verificados. La publicación no sustituye la prueba física.

- Probar cámara, reconocimiento, sonido y tacto en Huawei y Samsung A56.
- Obtener video local reproducible de un perro cruzando para evaluar precisión del modelo y movimiento rápido. No está implementada todavía la selección de video en la aplicación.
- Si el ID se pierde, no se infiere retorno ni salida en el intervalo invisible. La alarma tiene límite de ~4 segundos y el silencio por retorno se aplica al mismo track confirmado.
- Los cruces dentro de la banda de histéresis o fuera del segmento no son una salida confirmada. Varias detecciones breves no equivalen a identificación individual.
- WASM no instalado ni medido; continúa como candidato a evaluar.
