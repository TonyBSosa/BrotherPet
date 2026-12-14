# Encargo acotado para Antigravity

Lee README.md y docs/SPEC-FLUJO-1.md, especialmente la resolución inicial de revisión. Implementa únicamente el flujo local de brotherPet. No regeneres la especificación ni amplíes alcance.

## Tecnología y límites

- Vite + TypeScript con interfaz sencilla, sin framework de UI para esta primera prueba.
- COCO-SSD lite_mobilenet_v2 + TensorFlow.js; WebGL con alternativa CPU visible.
- Antes de incorporar pesos registra fuente, licencia, versiones y tamaño de descarga. Si no puedes verificar licencia del artefacto, informa el bloqueo sin sustituirlo silenciosamente.
- Inferencia local, solo clase dog para tracking, sin grabación ni envío de imágenes.
- Sin backend, cuentas, servicios Google, modelos generativos ni despliegues. No edites README.md ni docs/: entrega instrucciones en IMPLEMENTACION-1.md.

## Resultado

Crear package.json, lockfile, index.html, tsconfig.json y código en src/. Incluir cámara trasera, inicio/stop, video con overlay sin desajustes de coordenadas, línea configurable con lado exterior, tracking, cruce del segmento, histéresis, supresión inicial ajustable de 5 s, alarma desbloqueada por gesto y eventos locales conforme al contrato provisional.

Al cambiar línea reinicia tracking. No inventes salida ante desaparición ni al crear un track ya en el exterior. Pausa al ocultar página. Libera cámara y recursos al detener; evita inferencias simultáneas. Muestra estados de cámara, detector, vigilancia y audio. Mide tiempo de carga e inferencia.

Incluye pruebas de la lógica pura de cruce: salida, entrada, trayectoria fuera del segmento, oscilación cerca del límite, pérdida de track y supresión de duplicados. Ejecuta comprobación TypeScript, pruebas y build. No declares probado el Huawei sin prueba real.

Entrega resumen corto con comandos, archivos creados, verificaciones realizadas y pendientes. No hagas commits ni push. Codex revisará e integrará; Tony probará en el Huawei cuando exista hosting HTTPS.
