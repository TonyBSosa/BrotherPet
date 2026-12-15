# Contexto y plan de brotherPet

> Plan histórico de arranque. Sus pendientes operativos no son una checklist actual: ya existe repositorio público, backend y demo. Consultar el [README](../README.md) y el [estado de entrega](ENTREGA.md).

## Acuerdos recuperados

Fuente: chat «Revisar los 9 transcripts del curso», proyecto Hackaton, consultado el 14 de diciembre de 2026.

- Nombre elegido por Tony: brotherPet, inspirado en Brother EYE.
- Detectar la salida de cualquier perro; no identificar individuos.
- Teléfono disponible: Huawei Mate 50 Pro.
- Priorizar rapidez, privacidad y ahorro de tokens de desarrollo.
- Procesar video localmente y enviar solo eventos pequeños a AWS.
- No incluir hábitos, varias cámaras, app nativa ni transmisión de video.
- Antigravity puede apoyar con interfaz y detección; Codex coordina contratos, integración y revisión. Tony prueba los dispositivos reales.
- Usar Kiro de forma real conforme a la convocatoria; confirmar condiciones de herramientas complementarias.

## Orden de trabajo

1. Preparar repositorio y documentar alcance.
2. En Kiro: revisar el alcance y generar una especificación breve con requisitos, diseño y tareas; conservar evidencia de su contribución real.
3. Implementar cámara y detector local con línea de salida. Probar en el Huawei por HTTPS antes de ampliar la interfaz.
4. Fijar contrato del evento e integrar AWS. Elegir el canal de aviso con una prueba en el receptor.
5. Verificar flujo completo y desconexión; medir detección y entrega por separado.
6. Completar README, demo pública y video. Reservar las últimas dos horas para cierre.

## Criterios para la primera prueba

- Cámara disponible con permiso explícito y botón para detenerla.
- Persona cruzando sin perro: no genera evento de perro.
- Perro dentro: no genera evento de salida.
- Perro cruzando hacia fuera: genera una sola alerta por cruce.
- Cruce hacia dentro: no genera alerta de salida.
- Mostrar errores de cámara/modelo y estado de vigilancia.
- Medir rendimiento real; no presentar metas como garantías.
- No enviar imágenes ni video a servicios externos.

## Gestión de tokens

- Una tarea acotada por herramienta, con archivos asignados.
- Compartir este resumen y el contrato necesario, no historiales completos.
- Elegir un detector preentrenado y comprobar su licencia antes de incorporarlo.
- Evitar auditorías generales y generación repetida del proyecto.
- Actualizar estado y siguiente tarea al cerrar cada bloque.

## Pendientes operativos

- Crear remoto GitHub público y conectar este checkout.
- Confirmar cuenta/región y presupuesto AWS.
- Confirmar acceso a Kiro y Antigravity.
- Identificar segundo dispositivo receptor.
- Confirmar formulario y avisos finales del hackatón.

## Entrega

El chat previo atribuye al transcript de la última clase el cierre del 14 de diciembre a las 23:59, hora del centro de México, coincidente ese día con Honduras. Requisitos allí resumidos: título, descripción, categoría, GitHub público con README, demo funcional, un solo video de máximo cinco minutos e integrantes reales. Pendiente de comprobar avisos posteriores.
