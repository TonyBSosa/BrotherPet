# Revisión de documentación — brotherPet

Revisión del 14 de diciembre de 2026 sobre el código consolidado en `master` a partir de `163e7bf`. Se contrastaron README, interfaz, controlador, detector, seguimiento, sincronización y handler Lambda. Es una revisión de documentación; no constituye una nueva validación física ni una auditoría del despliegue AWS.

## Inconsistencias corregidas

| Hallazgo | Evidencia y corrección |
|---|---|
| README con «versión 0.3.0», pero `package.json` declara `0.1.0`. | Se eliminó la versión del encabezado descriptivo. No se inventó una nueva release ni se cambió la versión del paquete para resolver una discrepancia documental. |
| Faltaban pasos para probar la aplicación y se mencionaba «Configurar línea». | Se documentaron los botones actuales: Iniciar vigilancia, Ajustar límite, Guardar límite y vinculación del cuidador. La simulación inicial se distingue de la cámara real. |
| Alarma descrita como fija de cuatro segundos o «no continua» incluso junto a «hasta regreso». | `src/alarm.ts` acepta 3, 5 o `return`. Se actualizaron README, guion y presentación para describir esas opciones y el silencio manual. |
| Diagrama con cola en `localStorage`. | `CloudEventPublisher` conserva hasta 50 eventos en memoria y `reset()` los descarta. El almacenamiento local solo conserva la preferencia de duración de alarma; las credenciales son temporales en memoria. |
| Guion afirmaba «no hay historial en la nube». | Lambda guarda eventos en DynamoDB y también mantiene registros de sesión, códigos y control de intentos. Se aclara que no se guardan imágenes ni video. |
| TTL presentado como borrado exacto a los siete días y uniforme para toda la tabla. | Los eventos tienen TTL de 7 días; las sesiones, 1 día; los códigos, 300 segundos; el control de intentos, 120 segundos. El borrado de DynamoDB es asíncrono. Los plazos de acceso se verifican en Lambda y no dependen de que se elimine un registro. |
| Diagrama con una flecha `POST /events` directamente desde DynamoDB al cuidador. | El cuidador consulta API Gateway, Lambda lee la tabla y la respuesta vuelve por la API. Se corrigió el recorrido y se añadieron vinculación y actividad. |
| La arquitectura omitía claves temporales, un solo cuidador y caducidad de acceso. | Código de ocho dígitos, un uso, cinco minutos; señal de cámara cada cinco segundos y acceso inválido tras un minuto sin actividad. La vinculación exige actividad de cámara reciente. Generar otro código revoca la credencial anterior. |
| «WebGL2» y «captura 720p» se presentaban como garantías. | El Worker intenta el backend WebGL y tiene alternativas WASM/CPU. `CameraModule` solicita 1280×720 como valores ideales, con cámara alternativa si hace falta. Se ajustó la descripción a esas condiciones. |
| Runtime Lambda `nodejs20.x` expuesto como estado actual sin configuración de despliegue versionada. | Se retiró el runtime exacto del README, diagrama y página técnica; se conserva la descripción del handler. No se cambió el runtime de ningún recurso AWS. |
| La checklist decía que faltaban el push, el repositorio público y la grabación. | Se comprobó acceso anónimo al repositorio y que su rama principal es `master`. El video local de 297.72 segundos está preparado. Adjuntarlo y enviar el formulario siguen pendientes de confirmación. |
| Instrucciones de instalación no distinguían frontend de backend. | Se añadieron versión compatible de Node, configuración `VITE_API_URL`, requisitos del handler y tabla. `npm ci` y el build del frontend no crean los recursos AWS. |
| Informes antiguos parecían describir el presente. | Se añadieron avisos de contexto histórico en la especificación inicial, plan, contribución de Kiro y diagnóstico. Se conservó la evidencia y la autoría original de esas iteraciones. |

## Aspectos que siguen teniendo límites

- **Versionado:** `package.json` y el lockfile siguen en `0.1.0`. Esta revisión no crea una release; conviene acordar una política de versiones antes de anunciar otro número.
- **Reproducción del backend:** el repositorio contiene el handler, pero no una plantilla de infraestructura ni un paquete separado con dependencias fijadas para Lambda. El README ahora identifica ese alcance, sin presentar la instalación local como un despliegue completo.
- **Pruebas físicas:** hay observaciones registradas de Huawei Mate 50 Pro y Samsung A56. No existe una tasa de precisión obtenida en un ensayo controlado, y esta revisión no repite pruebas físicas del flujo actual. Una confianza de detección del 80 % no significa un 80 % de aciertos.
- **Modo hasta regreso:** requiere un retorno detectado o un silencio manual. Si el perro no vuelve a ser visible, la aplicación no puede deducir el regreso.
- **Pérdida de conexión:** los pendientes no se conservan tras una recarga y una sesión puede caducar antes de recuperar internet. La cola en memoria no garantiza la entrega de todos los eventos.
- **Entrega:** el archivo de video está fuera de Git y no tiene un enlace público de descarga en el README. La categoría, los correos de integrantes y el envío del formulario no se han confirmado.
- **Informes históricos:** las cifras de `QA-*`, los pendientes de las primeras pruebas y la exclusión inicial del backend se conservaron como historia. No deben usarse como una descripción de la versión actual.

## Comprobaciones

- Repositorio accesible sin autenticación: `private: false`, rama predeterminada `master`, según la API pública de GitHub.
- Demo, presentación y tecnología: HTTP 200. Esto verifica los enlaces, no la ejecución de todas sus funciones.
- Comprobados 16 enlaces Markdown internos y el cierre de bloques de código en ocho documentos, sin destinos ausentes.
- `npm test`: 37 pruebas aprobadas en cinco archivos. `npm run build`: TypeScript y compilación aprobados. `git diff --check`: sin errores de espacios.

## Referencias

- [TTL de DynamoDB: eliminación asíncrona](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/TTL.html).
- [Documentación oficial de AWS Amplify Gen 3](https://docs.aws.amazon.com/amplify/latest/userguide/welcome.html): se comprobó la denominación; no era una inconsistencia.
- [Repositorio público](https://github.com/TonyBSosa/BrotherPet).
- Código: `src/main.ts`, `src/alarm.ts`, `src/camera.ts`, `src/crossing.ts`, `src/cloudSync.ts`, `src/detector.worker.ts`, `aws/lambda/events.mjs`, `package.json` y `amplify.jsonc`.

`private: true` en `package.json` evita la publicación accidental del paquete en npm; no hace privado el repositorio de GitHub.
