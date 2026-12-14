# Propuesta visual · Panel móvil brotherPet

Objetivo: mejorar legibilidad, jerarquía táctil y ergonomía en **Huawei Mate 50 Pro** y **Samsung A56** sin alterar `index.html` ni `src/*.ts`.

## Criterios aplicados en `src/styles.css`

1. **Controles táctiles ≥ 44×44 CSS px**
   - `--target-size: 44px` aplicado a `.btn`, `select`, `input` y enlaces `.btn` (`Reiniciar con CPU`) con `display: inline-flex` para alinear altura y centro.
   - `:focus-visible` de alto contraste (`#38bdf8`) y respuesta táctil (`scale(0.98)`).

2. **Jerarquía visual de acciones**
   - **Acción principal** (`#toggle-btn`): verde de alto contraste (`#22c55e`) al iniciar, rojo (`#ef4444`) al detener (`.is-active`).
   - **Configurar / Cancelar línea** (`#edit-line-btn`): acento azul (`#38bdf8`) que ocupa ancho completo en móvil vertical para facilitar el toque antes de marcar A y B.
   - **Cambiar lado exterior** (`#flip-side-btn`): acento naranja (`#fb923c`), coherente con la flecha `EXTERIOR` dibujada en el canvas.
   - **Silenciar alarma** (`#silence-alarm-btn`): acento rojo suave (`#f87171`) y ancho completo en móvil vertical para localizarlo al instante durante una alerta.

3. **Cero desbordamiento en 360, 393 y 412 CSS px + soporte horizontal**
   - `.status-grid`: 2 columnas (`minmax(0, 1fr)`) en móvil vertical y 4 columnas desde `600px` o en orientación horizontal.
   - `.controls-bar`: cuadrícula de 2 columnas en móvil vertical (`min-width: 0` en hijos e inputs al `100%`), evitando desbordes por botones largos.
   - Orientación horizontal (`@media (orientation: landscape) and (max-height: 540px)`): distribución en 2 columnas con el video fijo a la izquierda y controles/métricas/eventos a la derecha.

4. **Integridad de video y toques**
   - `#camera-video` conserva `width: 100%; height: auto; display: block;` y `#overlay-canvas` conserva `position: absolute; inset: 0; width: 100%; height: 100%; touch-action: pan-y;` sin `!important`, permitiendo que `overlay.ts` alterne `touchAction` (`none` en edición, `pan-y` fuera de edición).
   - No se añaden pseudo-elementos sobre `.video-stage`.
