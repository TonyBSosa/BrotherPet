# brotherPet

**Tu viejo teléfono. Su nuevo guardián.**

brotherPet convierte un teléfono que ya tienes en una cámara para vigilar la salida de tu perro. Detecta cuándo cruza hacia el exterior, hace sonar una alarma y puede avisar a un segundo teléfono. Las imágenes se analizan en el dispositivo: no se suben fotografías ni video a AWS.

El proyecto nació de una necesidad personal de cuidar a mi perrita. Combina bienestar animal, reutilización de dispositivos y privacidad en un prototipo web para el Hackatón Código Facilito + AWS.

- [Probar brotherPet](https://brotherpet.amplify.app)
- [Presentación del proyecto](https://brotherpet.amplify.app/presentacion/)
- [Cómo está construido](https://brotherpet.amplify.app/tecnologia.html)

## Cómo probarlo

Necesitas un teléfono con cámara y un navegador compatible. Para recibir avisos en otro dispositivo, ambos teléfonos necesitan internet. Mantén las páginas abiertas, en primer plano y con la pantalla encendida.

1. Abre la demo y pulsa **Comenzar**. En el teléfono que vigilará la puerta, elige **Modo Cámara → Configurar cámara**.
2. Pulsa **Iniciar vigilancia**, permite el acceso a la cámara y espera a que termine de preparar el detector. La primera carga descarga el modelo de inteligencia artificial.
3. Pulsa **Ajustar límite**, toca dos puntos sobre la imagen y comprueba que la flecha **EXTERIOR** señale hacia fuera. Puedes invertir el lado o usar los atajos de dirección. Pulsa **Guardar límite**.
4. Activa o prueba el sonido. En los ajustes puedes elegir una alarma de **3 segundos**, **5 segundos** o **hasta que se detecte el regreso**, además del área de análisis y el motor del detector.
5. Para recibir avisos en un segundo teléfono, abre la misma demo, elige **Modo Cuidador → Recibir alertas** e introduce el código de ocho dígitos que muestra la cámara. Pulsa **Vincular y escuchar alertas**.
6. Comprueba el funcionamiento con una salida y un regreso visibles. Perder al perro de vista no confirma que haya regresado.

La animación de la página inicial es una **simulación explicativa**. La vigilancia real comienza al iniciar la cámara y conceder el permiso.

## Qué hace actualmente

- **Detección local:** TensorFlow.js ejecuta COCO-SSD en un Web Worker. La interfaz selecciona MobileNet V2 por defecto y permite Lite V2. El modo automático intenta WebGL y recurre a WASM, con respaldo CPU si este no está disponible.
- **Límite configurable:** avisa al cruzar de interior a exterior o tras dos detecciones en el lado exterior. Por eso también puede avisar si el perro aparece ya afuera, sin observar todo el cruce.
- **Regreso confirmado:** requiere dos detecciones en interior para confirmar el retorno, silenciar la alarma correspondiente y permitir nuevas salidas. El seguimiento usa posición, no identidad del animal.
- **Vinculación temporal:** admite un cuidador vinculado a la vez. El código dura cinco minutos y se consume una sola vez; generar otro revoca el vínculo anterior. Recargar o cerrar la página requiere iniciar y vincular de nuevo.
- **Avisos mediante AWS:** la cámara envía salidas, regresos y señales de actividad. El cuidador consulta los últimos 30 eventos cada dos segundos; no recibe imágenes ni video.

## Arquitectura y privacidad

```mermaid
flowchart LR
    C[Teléfono Cámara] --> D[Detección y seguimiento locales]
    D --> A[Alarma local]
    D -->|Eventos JSON| API[Amazon API Gateway]
    C -->|Vinculación y actividad| API
    R[Teléfono Cuidador] -->|Consultas cada 2 s| API
    API --> L[AWS Lambda]
    L <--> DB[Amazon DynamoDB]
    API -->|Eventos y estado de sesión| R
    R --> AR[Alarma e historial]
    H[AWS Amplify Gen 3] -->|Web por HTTPS| C
    H -->|Web por HTTPS| R
```

La API usa `POST /events` con una acción y una credencial en el cuerpo JSON. Las consultas antiguas `GET /events?roomId=...` ya no permiten acceder a los eventos.

- **En el teléfono:** captura sin micrófono, análisis de imágenes y cola de hasta 50 eventos pendientes en memoria. La cola y las credenciales se pierden al detener o recargar la sesión. Solo la preferencia de duración de alarma se conserva en `localStorage`.
- **En AWS:** eventos y registros de vinculación, sesión y control de intentos. La cámara envía actividad cada cinco segundos; el acceso caduca tras un minuto sin actividad. Al detener la vigilancia solicita el cierre; si falla esa solicitud, se aplica la caducidad por inactividad.
- **Retención:** los eventos llevan un TTL de siete días. Los códigos y sesiones tienen plazos distintos. TTL permite eliminar registros vencidos, pero el borrado físico es asíncrono; no garantiza eliminación exacta al séptimo día. [Referencia de AWS sobre TTL](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/TTL.html).

La inferencia es local, pero la aplicación descarga recursos y el modelo, y los avisos remotos requieren internet. No se promete funcionamiento completamente offline ni ausencia de datos en la nube.

Ver [diagrama detallado](docs/arquitectura.mmd) y [hallazgos de la revisión](docs/REVISION-DOCUMENTACION.md).

## Ejecutar y comprobar el proyecto

Requisitos: **Node.js 22 o 24 y npm**, compatibles con las dependencias actuales del repositorio.

```sh
git clone https://github.com/TonyBSosa/BrotherPet.git
cd BrotherPet
npm ci
npm run dev
```

Abre `http://localhost:5173`. El servidor escucha también en la red local, pero una dirección HTTP de la LAN no equivale a `localhost`: para acceder a la cámara desde otro teléfono necesitas HTTPS confiable.

```sh
npm run typecheck
npm test
npm run build
npm run preview
```

`npm run build` comprueba TypeScript y genera el sitio en `dist/`. `npm run preview` sirve esa compilación para una comprobación local.

### Configurar otra API

La aplicación usa por defecto la API de la demo indicada en `src/cloudSync.ts`. Para usar una propia, define en `.env.local` antes de iniciar o compilar:

```dotenv
VITE_API_URL=https://tu-api.execute-api.us-east-2.amazonaws.com
```

Las variables `VITE_*` son públicas en el navegador; no deben contener claves de AWS ni otros secretos.

`amplify.jsonc` configura la compilación del frontend. Ejecutar `npm ci` o compilar **no crea ni despliega el backend**. El repositorio incluye `aws/lambda/events.mjs`, pero no una plantilla de infraestructura completa. Una instalación propia necesita una API con `POST /events` y CORS, una función Lambda y una tabla DynamoDB con claves `roomId` y `sk`, y TTL habilitado en `ttl`.

Lambda debe resolver `@aws-sdk/client-dynamodb` y `@aws-sdk/lib-dynamodb`, tener permisos `Query` y `PutItem`, y usar `TABLE_NAME` para seleccionar la tabla (por defecto, `brotherpet-events`). Estas dependencias no forman parte del paquete del frontend.

## Validación y límites

- **Automatización:** 37 pruebas en cinco archivos, comprobación de TypeScript y compilación. Las pruebas verifican lógica con dependencias simuladas; no miden precisión ni compatibilidad con todos los teléfonos.
- **Pruebas físicas registradas:** Huawei Mate 50 Pro y Samsung A56, con detección, salida, alarma y retorno. El [diagnóstico histórico](docs/DIAGNOSTICO-MEJORAS.md) distingue observaciones físicas de mediciones de escritorio. No se dispone de una tasa de acierto medida en un ensayo controlado.
- **Primer plano:** el análisis se pausa al ocultar la página de cámara. El navegador puede suspender cámara, sonido y consultas al cambiar de aplicación o bloquear la pantalla. No hay notificaciones push ni vigilancia garantizada en segundo plano.
- **Visibilidad:** iluminación, ángulo, oclusiones y rendimiento afectan la detección. Un cruce completo entre dos imágenes analizadas puede perderse. La captura solicita 720p como resolución ideal; la resolución real depende de la cámara.
- **Seguimiento:** no identifica perros individuales y puede confundir sus recorridos si hay varios animales. No confirma el regreso solo porque el perro desaparezca del encuadre.
- **Conectividad y costes:** una interrupción prolongada de internet puede hacer caducar la sesión y perder eventos pendientes. El uso de AWS puede generar costes; no se garantiza servicio gratuito ilimitado.
- **Alcance:** es una herramienta de apoyo; no sustituye barreras físicas ni garantiza prevenir escapes.

## Documentación y desarrollo

- [Contribución documentada de Kiro](docs/KIRO-CONTRIBUCION.md), con el alcance de cada sesión.
- [Especificación inicial](docs/SPEC-FLUJO-1.md): diseño histórico del primer flujo local.
- [Guía de demostración](docs/GUION-DEMO.md) y [guion de grabación](docs/GUION-GRABACION-TONY.md).
- [Estado de entrega](docs/ENTREGA.md).
- [Hallazgos y correcciones de esta revisión](docs/REVISION-DOCUMENTACION.md).

Los documentos `QA-*`, el plan inicial y los informes de implementación conservan resultados de iteraciones anteriores. Sus versiones, cifras y pendientes no describen necesariamente el estado actual. La rama principal del repositorio es `master`.
