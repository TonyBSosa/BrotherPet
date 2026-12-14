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

Planeación inicial. No hay aplicación ejecutable ni recursos AWS desplegados. El detector, su licencia, el rendimiento en el Huawei y el mecanismo de aviso remoto deben validarse.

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
