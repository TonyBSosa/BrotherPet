# Contribución real de Kiro a brotherPet

> Registro histórico de las sesiones y aportaciones de Kiro. Las descripciones de archivos, componentes propuestos y correcciones corresponden a esas sesiones; esos archivos recibieron cambios posteriores. El [README](../README.md) y la [revisión de documentación](REVISION-DOCUMENTACION.md) describen el estado actual sin atribuir a Kiro trabajo posterior.

Registro de los archivos creados y las decisiones tomadas por Kiro en este proyecto.  
No atribuye trabajo ajeno ni inventa historial, capturas ni métricas.

---

## Archivos creados por Kiro

### Sesión 1 — Especificación del flujo 1
Worktree: `c:\Users\Tony_\OneDrive\Documentos\ChatGPT\Hackaton`

| Archivo | Descripción |
|---|---|
| `docs/SPEC-FLUJO-1.md` | Especificación completa del flujo cámara → detección → cruce → alarma local: 17 requisitos funcionales, 7 no funcionales, diseño de módulos, lógica de cruce, contrato provisional del evento de salida y 10 tareas con criterios de aceptación. |

**Decisiones registradas en ese documento:** elección del modelo (D-01), framework de inferencia (D-02), ventana de supresión (D-03), algoritmo de tracking (D-04), hosting HTTPS (D-05), formato de alarma (D-06) y contrato del evento (D-07). Todas marcadas como pendientes; ninguna se asumió sin evidencia.

---

### Sesión 2 — Presentación y entrega
Worktree: `C:\Users\Tony_\.codex\worktrees\brotherpet-kiro\BrotherPet`  
Rama: `codex/kiro-entrega`

| Archivo | Descripción |
|---|---|
| `public/presentacion/index.html` | Página estática responsive en español, sin dependencias externas. Explica problema, flujo de uso, detector, papel de AWS y límites. Enlace relativo al panel. No solicita cámara ni datos. |
| `docs/ENTREGA.md` | Checklist de entrega con distinción explícita entre campos verificados y pendientes de confirmar en el formulario/canal oficial. |
| `docs/GUION-DEMO.md` | Guión de video de 3–4 min con estructura, tiempos, lo que no decir y checklist previo a grabar. |
| `docs/arquitectura.mmd` | Diagrama Mermaid que separa visualmente lo implementado (Amplify, flujo local) de lo propuesto (API Gateway, Lambda, DynamoDB, aviso remoto). |
| `docs/KIRO-CONTRIBUCION.md` | Este archivo. |

---

## Decisiones tomadas en la sesión 2

- La presentación usa CSS embebido sin frameworks para no añadir dependencias y cumplir la restricción del encargo.
- El diagrama Mermaid usa `stroke-dasharray` y color ámbar para los componentes propuestos, diferenciándolos del estado implementado sin ambigüedad.
- El guión excluye explícitamente afirmaciones no verificadas (tiempos de respuesta, precisión de detección, caracterización de COCO-SSD como "IA de AWS").
- La checklist de entrega no declara cumplidos campos sin confirmar (categoría, repositorio público, integrantes, video).

---

## Lo que Kiro no hizo

- No modificó `src/`, `tests/`, `index.html` raíz, `package*.json`, `amplify.jsonc` ni ningún archivo de otra rama.
- No instaló dependencias, no ejecutó el servidor de desarrollo, no desplegó ni hizo push.
- No inventó métricas de rendimiento ni capturas de pantalla del Huawei.
- No atribuyó a Kiro el trabajo de Codex (implementación TypeScript, pruebas, despliegues en Amplify) ni el de Antigravity (estilos, diseño).

---

## Fuentes consultadas para este commit

- `README.md` — estado del proyecto y demo URL.
- `docs/TRABAJO-PARALELO.md` — asignación de ramas y archivos.
- `docs/QA-0.1.5.md` — estado de validación, herramientas, pendientes.
- `docs/PRUEBA-HUAWEI.md` — historial de pruebas físicas y comportamientos observados.
- `src/types.ts` — contratos de tipos (ExitEvent, estados de cámara, vigilancia, audio).
- `src/main.ts` — flujo de control completo para entender qué es real y qué es propuesto.
- `tasks/KIRO-ENTREGA.md` — encargo explícito para esta sesión.

---

## Sesión 3 — Correcciones de exactitud (commit sobre 8ab71db)

### Correcciones aplicadas

| Archivo | Problema corregido |
|---|---|
| `docs/ENTREGA.md` | Los ítems de video, integrantes y visibilidad pública del repositorio estaban marcados con `[x]` a pesar de estar pendientes. Ahora aparecen como `[ ]` sin marcar. Solo se marcan como cumplidos README existente y demo funcional por HTTPS. |
| `docs/GUION-DEMO.md` | Se eliminó "El perro (o quién haga las veces de perro en la prueba)": la sustitución por una persona no es una prueba de detección canina. Se añadió instrucción explícita para declarar en la narración si una escena usa detecciones simuladas. |
| `docs/GUION-DEMO.md` | "El modelo se descarga una vez" → se aclara que la descarga puede repetirse según caché/navegador. |
| `docs/GUION-DEMO.md` | "Cada commit genera una URL de preview" → corregido a que el hosting está activo en Amplify Gen 3; la generación de previews depende de la configuración de la rama. |
| `docs/GUION-DEMO.md` | Se añade que la alarma dura aproximadamente 4 segundos por ciclo (no es continua) y que el retorno requiere que el detector confirme al perro en el interior; desaparecer del encuadre no equivale a retorno. |
| `docs/GUION-DEMO.md` | Se añade a "Lo que no decir": no sustituir al perro por una persona, no afirmar continuidad de la alarma, no afirmar retorno automático por desaparición, no afirmar previews automáticas por commit, no presentar como validado en Huawei lo obtenido solo en escritorio. |
| `docs/GUION-DEMO.md` | Checklist ampliada: retorno confirmado con detección real, declaración de simulación si aplica, validación en Huawei pendiente. |
| `public/presentacion/index.html` | Paso 3: "se descarga una vez" → "puede repetirse si el navegador no conserva los pesos en caché"; "analiza cada imagen" → "analiza las imágenes a una frecuencia que depende del hardware". |
| `public/presentacion/index.html` | Paso 5: se añade duración aproximada de la alarma (~4 s) y se aclara que el retorno requiere detección activa en el interior, no solo desaparición del encuadre. |
| `public/presentacion/index.html` | Sección detector: "una sola vez" → descarga inicial con nota de caché. |
| `public/presentacion/index.html` | Sección AWS: "Cada rama genera una URL de preview" → "la generación de URLs de preview depende de la configuración de cada rama en Amplify". Badge renombrado de "Hosting + preview" a "Hosting estático". |
| `public/presentacion/index.html` | Límites: se separan los ítems de alarma y retorno en dos puntos distintos con detalle; se añade que la validación física está pendiente. |
| `docs/arquitectura.mmd` | Nodo Amplify: "preview por rama" → "(preview según config de rama)". |

### Decisiones de esta sesión

- No se tocaron archivos fuera del alcance autorizado.
- Los cinco ítems corregidos responden directamente a las seis instrucciones del encargo de revisión; no se amplió el alcance.
