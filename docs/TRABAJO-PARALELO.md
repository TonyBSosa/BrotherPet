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

- Antigravity entregó `df05882`. Codex lo integró localmente y consultó a Antigravity por CLI sobre las dimensiones medidas. La corrección de alineación y el indicador de edición se aplicaron en la rama principal.
- Kiro entregó `8ab71db` en su rama. La segunda revisión debe reflejar el motor WASM en un Web Worker, la descarga del modelo según la caché, el despliegue manual de la preview y los límites de la detección. Revisar el guion y las casillas de entrega antes de integrar.
- Codex mantiene la validación del detector por separado. Una simulación de toques no mide la precisión al detectar perros.

## Comprobación de la interfaz

Con Chrome instalado y las dependencias del proyecto disponibles, ejecutar `node scripts/qa-touch-layout.mjs`. Se puede pasar como argumento la ruta a otro archivo CSS para comparar. La prueba usa un servidor local temporal y una cámara simulada en tres resoluciones, con seis tamaños de pantalla. Comprueba los dos toques, el tamaño de los controles, el ancho de la página y la coincidencia de los bordes del video y del canvas.

Con los estilos de `df05882`, la altura mínima del contenedor excedía en 10,125 px la altura de la imagen para una fuente 1280 × 720 en pantalla de 360 × 800. La animación de pulsación también reducía el tamaño visible de un botón. Tras la corrección pasaron las 18 combinaciones. Falta comprobar el comportamiento en dispositivos físicos.
