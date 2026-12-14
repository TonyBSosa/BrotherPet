# UI Changelog · codex/antigravity-ui

## Cambios realizados

- `src/styles.css`:
  - Fijado `--target-size: 44px` para garantizar controles táctiles de al menos `44×44` CSS px en botones, `<select>`, `<input>` y enlace `a.btn`.
  - Diferenciación visual de acciones: `#toggle-btn` (verde/rojo), `#edit-line-btn` (azul), `#flip-side-btn` (naranja, alineado con indicador `EXTERIOR`), `#silence-alarm-btn` (rojo suave destacado).
  - Estilizado `#crossing-status` como barra de estado destacada y `#sampling-warning:not([hidden])` como alerta ámbar.
  - Ajustadas `.status-grid`, `.controls-bar` y `.metrics-bar` con `minmax(0, 1fr)` y `min-width: 0` para evitar desbordamiento horizontal en `360`, `393` y `412` CSS px.
  - Añadido layout de dos columnas para orientación horizontal (`@media (orientation: landscape) and (max-height: 540px)`).
  - Conservados `#camera-video` (`width: 100%; height: auto`), `#overlay-canvas` (`position: absolute; inset: 0; width: 100%; height: 100%; touch-action: pan-y;`) y ausencia de pseudo-elementos sobre el video.
- `design/MOBILE-UI-NOTES.md`: notas de diseño y decisiones visuales.

## Comprobaciones realizadas

- `npm run typecheck` (`tsc --noEmit`): aprobado sin errores.
- `npm test` (`vitest run`): 3 archivos, 17/17 pruebas aprobadas (`tests/alarm.test.ts`, `tests/crossing.test.ts`, `tests/lifecycle.test.ts`).
- `npm run build` (`tsc --noEmit && vite build`): compilación exitosa (`dist/assets/index-s9mpKb19.css 5.91 kB`).
- Verificación de ancho sin desbordamiento horizontal en `360`, `393` y `412` CSS px y orientación horizontal: revisado por reglas CSS (`minmax(0, 1fr)`, `min-width: 0`, `--target-size: 44px`); pendiente de inspección visual en navegador/teléfono real.

## Pendientes (requieren dispositivo físico o cambios fuera de CSS)

1. **Pruebas físicas pendientes**: no se ha validado en **Huawei Mate 50 Pro** ni **Samsung A56** reales (tampoco se declara probado mediante emulación).
2. **Mejoras sugeridas para Codex (requieren HTML/TS)**:
   - En `src/main.ts`: alternar una clase CSS (ej. `is-editing`) en `#edit-line-btn` y en `.video-stage` cuando `overlay.isEditing()` sea `true`, para que **Cancelar configuración** cambie visualmente de color y el borde del video muestre estado activo de edición.
   - En `src/main.ts`: alternar una clase (ej. `is-alarm-active`) en `#silence-alarm-btn` cuando la alarma esté sonando, para resaltarlo aún más solo durante una alerta activa.
