# brotherPet

Prototipo web para reutilizar un teléfono como cámara fija, detectar un perro que cruza una salida y avisar a su cuidador.

## Primer entregable

- Cámara del Huawei Mate 50 Pro desde una página HTTPS abierta en primer plano.
- Detector de perros preentrenado ejecutado en el dispositivo.
- Línea configurable con dirección de salida y control de alertas duplicadas.
- Alarma local y aviso en un segundo dispositivo.
- Registro de eventos y estado de conexión en AWS.
- Video procesado localmente; sin transmisión remota en el MVP.

## Estado

La versión 0.1.7 ejecuta COCO-SSD en el teléfono con un Web Worker y WASM. Permite elegir el sentido de salida o dibujar una línea. Guarda eventos en memoria y activa una alarma local. Dos observaciones interiores consecutivas tras el retorno del mismo perro seguido permiten silenciar la alarma y volver a avisar. El sitio está alojado en AWS Amplify Gen 3, entorno preview, us-east-2. Siguen pendientes la validación física de esta versión y los avisos remotos. Ver [pruebas y límites](docs/QA-0.1.7.md).

Pulsa **Configurar línea** y toca los dos extremos del umbral en la imagen. Verifica que la flecha **EXTERIOR** apunte hacia fuera y usa **Cambiar lado exterior** si hace falta. Si el perro cruza de abajo hacia arriba mientras se desplaza a la izquierda, una línea horizontal con el exterior arriba sigue siendo válida. Deja espacio visible a ambos lados. Los atajos de dirección reemplazan el trazado por una línea centrada.

**Demo de prueba:** https://preview-fg6i--brotherpet.amplify.app

## Ejecutar

Requiere Node.js y npm.

```sh
npm ci
npm run dev
```

La cámara funciona en localhost en la computadora; para abrir desde el Huawei se requiere un origen HTTPS confiable. Una dirección HTTP de la red local no sustituye HTTPS.

```sh
npm run typecheck
npm test
npm run build
```

La primera carga descarga los pesos del detector (~18.56 MB según el registro de implementación). Las imágenes se procesan en el dispositivo. La vigilancia se pausa si la pestaña queda oculta. Cambiar la línea reinicia el seguimiento.

## Arquitectura propuesta

Teléfono (cámara y detección local) → API Gateway + Lambda → DynamoDB → panel del cuidador.

Hosting propuesto: AWS Amplify Hosting. La selección final depende de pruebas y acceso a la cuenta AWS. No se promete recepción de avisos con el receptor bloqueado hasta comprobarla.

## Documentación

- [Contexto y plan](docs/PLAN.md)
- [Primera tarea para Kiro y Antigravity](docs/PRIMERA-TAREA.md)

## Hackatón

[Código Facilito + AWS](https://codigofacilito.com/aws/hackathon). La convocatoria pide construir con ayuda de Kiro. Se documentará su contribución real; crear archivos de especificación no sustituye utilizar la herramienta.

Según el transcript revisado en el chat previo, la entrega incluye repositorio público, README, demo funcional y un único video de máximo cinco minutos. Confirmar avisos finales y formulario en el canal oficial.

## Limitaciones

Prototipo de apoyo al cuidado de mascotas. Necesita visibilidad del cruce, cámara fija y navegador activo. Las latencias y tasas de detección se publicarán después de medirlas.
