# Encargo para Antigravity: panel móvil

Lee README.md y docs/TRABAJO-PARALELO.md. Trabaja solo en la rama codex/antigravity-ui y su worktree. No cambies la rama de la carpeta principal Hackaton.

## Objetivo

Mejorar claridad visual y uso táctil del panel existente de brotherPet para Huawei Mate 50 Pro y Samsung A56. La lógica y el HTML los conserva Codex; esta tarea está limitada a CSS y propuesta visual.

## Archivos permitidos

- src/styles.css
- design/ (propuestas, mockups propios y notas, sin videos/fotos privados)
- docs/UI-CHANGELOG.md

## Entregar

- Estilos legibles y coherentes, estados visibles y controles táctiles de al menos 44×44 CSS px.
- Diseño sin desbordamiento horizontal en 360, 393 y 412 CSS px; considerar orientación horizontal.
- Diferenciar acciones principales, Configurar línea, Cancelar configuración, Cambiar lado exterior y Silenciar alarma.
- Evitar que la superposición cambie de escala o posición respecto al video. Conservar proporción, canvas superpuesto y touch-action controlado por el módulo.
- Mantener desplazamiento normal cuando la línea no está en edición. No alterar nombres/IDs de controles ni introducir pseudo-elementos que capturen toques sobre el video.
- En UI-CHANGELOG.md: cambios, comprobaciones reales, pendientes y cualquier mejora que necesite HTML/TypeScript, para que Codex la implemente.

No añadas frameworks, fuentes remotas, dependencias, llamadas a IA, servicios externos ni generación de backend. No edites index.html, src/*.ts, package*.json, configuración, pruebas ni otros docs. No despliegues ni hagas push/merge. No inicies un servidor persistente.

Haz un solo commit local al terminar. Informe final breve con hash, archivos y comprobaciones. No declares probado un teléfono físico mediante emulación.
