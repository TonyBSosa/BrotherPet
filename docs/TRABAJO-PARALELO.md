# Distribución de trabajo paralelo

Fecha: 14 diciembre 2026. Base: versión 0.1.5 publicada en Amplify preview. Hay pruebas con modelo real/cámara sintética y pruebas móviles con detecciones controladas; falta validación física del retorno y precisión con perro corriendo.

## Ramas y propiedad de archivos

| Responsable | Rama | Propiedad exclusiva |
|---|---|---|
| Codex, chat principal | master (integración) | src/*.ts, index.html, tests/, scripts/, package*.json, configuración, README.md y despliegues |
| Antigravity | codex/antigravity-ui | src/styles.css, design/, docs/UI-CHANGELOG.md |
| Kiro | codex/kiro-entrega | public/presentacion/, docs/ENTREGA.md, docs/GUION-DEMO.md, docs/arquitectura.mmd, docs/KIRO-CONTRIBUCION.md |

Cada herramienta abre su worktree dedicado. Cambiar solo de rama en la misma carpeta no permite trabajo simultáneo seguro. No editar documentos de asignación ni archivos de otro responsable. Si necesita un cambio fuera de alcance, describirlo en su informe y continuar lo independiente.

## Orden

1. Antigravity y Kiro trabajan en paralelo sobre sus archivos.
2. Codex mantiene la función principal y pruebas.
3. Cada herramienta entrega un commit local, lista de archivos, comprobaciones realizadas y pendientes. Sin push, merge ni despliegue desde las ramas de trabajo.
4. Codex revisa el diff, integra un bloque a la vez y ejecuta verificaciones pertinentes antes de publicar preview.

## Reglas de eficiencia

- Una tarea concreta por herramienta, sin auditoría general ni nueva arquitectura.
- Leer README y su encargo; consultar otros archivos solo si son necesarios.
- No añadir dependencias, modelos, servicios ni servidores de desarrollo persistentes. Reutilizar los scripts actuales para comprobaciones finitas.
- Informes breves: resultado, commit, archivos, validación, bloqueos.
- Si no puede ejecutar una comprobación, declararlo; no pedir permisos para cambios ajenos a su alcance.
- Mantener evidencia real de Kiro y fuentes/licencias. No atribuir a una herramienta trabajo que no hizo.

## Estado de coordinación

No se lanzó delegación automática: Orca no se encuentra disponible en esta sesión. Los encargos se entregan abriendo los worktrees en Antigravity y Kiro. La asignación no significa que estén ejecutándose.
