# Prueba de dirección y velocidad en 0.1.7

## Diagnóstico

Una prueba anterior mostraba el motor de diagnóstico CPU y latencias por imagen de 4512 a 4577 ms, unas 0,22 imágenes por segundo. En ese intervalo puede perderse una trayectoria completa. La prueba no determina si se seleccionó CPU manualmente o mediante un enlace anterior.

El recorrido reportado fue diagonal, de abajo hacia arriba con desplazamiento hacia la izquierda. La línea horizontal con el exterior arriba era coherente con ese recorrido. En el tramo de pantalla estable, los dos intervalos con un centro amarillo visible empezaron con el punto ya arriba de la línea. La grabación no muestra una secuencia continua de detecciones desde el interior hasta el exterior. No permite separar los cruces omitidos entre análisis de los fallos de reconocimiento.

El material disponible fue una captura de pantalla comprimida con la interfaz superpuesta. Procesar de nuevo el área visible de la cámara no reproduce la señal original. No se usó para entrenar, ajustar umbrales ni estimar precisión.

## Cambios

- El panel ignora la selección antigua `?backend=cpu` y arranca con WASM. WebGL sigue disponible. La vista de cámara muestra motor, imágenes por segundo y una advertencia por debajo de cuatro imágenes por segundo. Ese umbral es orientativo.
- Cada atajo centra una línea perpendicular a la dirección elegida y marca el exterior. La edición manual sigue disponible. Una respuesta del detector capturada antes de mover la línea se descarta al evaluar la nueva configuración.
- El servidor local de desarrollo excluye las carpetas de grabaciones y diagnóstico. El despliegue usa únicamente la salida compilada de Vite.

## Evidencia reproducible

- La compilación publicada pasó 24 pruebas, la verificación de tipos y la compilación del sitio. Se añadieron después dos casos sintéticos para comprobar el recorrido diagonal sobre una línea manual y el efecto de observar solo posiciones exteriores.
- `node scripts/qa-touch-layout.mjs` pasó 18 combinaciones de video y pantalla en Chrome con cámara simulada.
- `scripts/qa-mobile-flow.js` registró tres salidas con línea manual y dos con el atajo izquierdo. Los retornos no sumaron salidas. Las detecciones fueron simuladas.
- La [vista previa 0.1.7](https://naldptmjz8--brotherpet.amplify.app/) respondió con HTTP 200 y el mismo archivo `index-sqxIXGdC.js` de la compilación local. Al abrirla con `?backend=cpu`, Chrome de escritorio mostró WASM. El modelo real procesó 20 imágenes de cámara sintética sin excepciones. La lectura final de 10,7 imágenes/s solo corresponde a ese ensayo de escritorio.

## Validación pendiente

En teléfono, comprobar primero el motor y la velocidad sin mover al perro. Con la cámara fija, confirmar que el punto amarillo aparece en el interior y que el perro permanece visible a ambos lados. Contar salidas, entradas, falsas alertas y omisiones. Repetir con otra escena antes de generalizar los resultados.
