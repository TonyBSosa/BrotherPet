# Especificación — Flujo 1: cámara → detección local → cruce de línea → alarma local

> Documento histórico del primer flujo local. Sus decisiones pendientes y exclusiones de backend describen aquella etapa. Para el funcionamiento actual, incluida la detección sostenida en exterior y los avisos por AWS, consultar el [README](../README.md).

Versión 0.2 · Estado: revisado para iniciar implementación; validación móvil pendiente  
Alcance: solo este flujo. No incluye backend, avisos remotos ni segunda pantalla.

---

## 1. Contexto y límites

brotherPet reutiliza un teléfono fijo como cámara de vigilancia. Este flujo cubre la detección local completa: desde el fotograma hasta la alarma audible en el mismo dispositivo, sin enviar nada a la red.

**Dentro del alcance**

- Acceso a la cámara trasera por `getUserMedia` en HTTPS.
- Inferencia de detección de objetos en el dispositivo (clase perro).
- Línea de cruce configurable y dirección de salida.
- Seguimiento de posición entre fotogramas para determinar dirección.
- Alarma audible local al detectar una salida.
- Control de duplicados durante el cruce.
- Registro de eventos en memoria (hora, identificador de cruce).
- Punto de integración documentado para un evento de salida (sin implementar).

**Fuera del alcance**

- Backend o almacenamiento en la nube. Se permite descargar aplicación, dependencias y modelo; se prohíbe enviar fotogramas o video.
- Identificación individual del perro.
- Varias cámaras simultáneas.
- Notificaciones push o avisos a un segundo dispositivo.
- Entrenamiento o ajuste de modelos.

---

## 2. Requisitos

### 2.1 Funcionales

| ID | Requisito |
|----|-----------|
| RF-01 | La aplicación solicita permiso de cámara al iniciar; si se deniega, muestra un mensaje de error claro. |
| RF-02 | El usuario puede iniciar y detener la cámara con un solo botón visible. |
| RF-03 | La aplicación selecciona la cámara trasera por defecto; si no está disponible, usa la frontal y lo indica. |
| RF-04 | El usuario puede dibujar o reposicionar una línea recta sobre el fotograma como límite de salida. |
| RF-05 | El usuario puede indicar cuál de los dos lados de la línea es el exterior. |
| RF-06 | El detector identifica cuadros delimitadores de perros en cada fotograma. |
| RF-07 | La aplicación asigna un identificador temporal a cada perro rastreado entre fotogramas consecutivos. |
| RF-08 | Se genera un evento de salida cuando el centroide de un perro cruza la línea desde el interior hacia el exterior. |
| RF-09 | No se genera evento si el perro cruza en sentido contrario (entrada). |
| RF-10 | No se genera evento si un objeto que no es perro cruza la línea. |
| RF-11 | Tras un cruce, se suprime cualquier evento adicional para ese identificador durante una ventana de tiempo configurable (valor por defecto a definir; ver §4). |
| RF-12 | Cuando se pierde el seguimiento de un perro, no se infiere una salida; el identificador se descarta. |
| RF-13 | Al detectar una salida, suena una alarma audible en el dispositivo. |
| RF-14 | Cada evento queda registrado en memoria con hora ISO-8601 e identificador de cruce. |
| RF-15 | La pantalla muestra el estado del modelo (cargando / listo / error) y el estado de vigilancia (activo / detenido). |
| RF-16 | Los cuadros delimitadores y la línea se superponen sobre el fotograma en tiempo real. |
| RF-17 | La aplicación expone un punto de integración (función o evento DOM) que recibirá el objeto de evento de salida; el contrato se fija antes de integrar AWS. |

### 2.2 No funcionales

| ID | Requisito |
|----|-----------|
| RNF-01 | La página debe funcionar en HTTPS; sin HTTPS el navegador bloqueará `getUserMedia`. |
| RNF-02 | Toda inferencia ocurre en el dispositivo; no se graba video ni se envían fotogramas o fragmentos de video. |
| RNF-03 | El modelo debe tener licencia compatible con uso en un prototipo público (a verificar; ver §4). |
| RNF-04 | La descarga inicial del modelo se documenta con URL, tamaño y origen. |
| RNF-05 | El tiempo de carga del modelo y la latencia de inferencia por fotograma se miden y se publican; no se declaran garantías sin resultados reales en el Huawei. |
| RNF-06 | La aplicación debe funcionar en el navegador del Huawei Mate 50 Pro (Chromium-based, Android); las pruebas de escritorio no validan el dispositivo. |
| RNF-07 | Si el modelo no carga, la cámara puede seguir activa y la aplicación muestra el error en pantalla. |

---

## 3. Diseño

### 3.1 Módulos

```
┌─────────────────────────────────────────────────────────────┐
│                        brotherPet UI                        │
│  Botón inicio/stop · Configuración de línea · Panel estado  │
└───────────┬────────────────────────────────────┬────────────┘
            │                                    │
     ┌──────▼──────┐                    ┌────────▼────────┐
     │  CameraModule│                    │   LineConfig    │
     │  getUserMedia│                    │  dibuja línea   │
     │  <video>     │                    │  lado exterior  │
     └──────┬──────┘                    └────────┬────────┘
            │ fotogramas                          │ parámetros
     ┌──────▼──────┐                             │
     │  Detector   │◄────────────────────────────┘
     │  (modelo    │  inferencia por fotograma
     │  preentren.)│  → [{bbox, score, class}]
     └──────┬──────┘
            │ detecciones
     ┌──────▼──────┐
     │  Tracker    │  asigna IDs temporales,
     │             │  mantiene posiciones previas
     └──────┬──────┘
            │ trayectorias
     ┌──────▼──────────────┐
     │  CrossingDetector   │  evalúa cruce de línea,
     │                     │  filtra duplicados
     └──────┬──────────────┘
            │ evento de salida
     ┌──────▼──────┐    ┌──────────────────┐
     │  AlarmModule│    │  EventLog (RAM)  │
     │  Audio API  │    │  + integrationHook│
     └─────────────┘    └──────────────────┘
```

### 3.2 Lógica de cruce

1. Para cada perro rastreado, se mantiene su posición respecto a la línea en el fotograma anterior (`lado_anterior`).
2. Si en el fotograma actual `lado_actual ≠ lado_anterior` y `lado_actual == exterior`, es un cruce de salida.
3. Si en el fotograma actual `lado_actual ≠ lado_anterior` y `lado_actual == interior`, es un cruce de entrada (sin evento).
4. Si el rastreo se interrumpe, se borra el estado del ID; no se infiere posición.

### 3.3 Control de duplicados

- Al generarse un evento de salida para un ID, ese ID entra en una lista de supresión con marca de tiempo.
- Ningún nuevo evento de salida se emite para ese ID hasta que transcurra la ventana de supresión (valor en §4) o el ID salga completamente del encuadre y vuelva a ser detectado como nuevo.

### 3.4 Contrato provisional del evento de salida

```json
{
  "eventType": "dog_exit",
  "trackId": "<string>",
  "timestamp": "<ISO-8601>",
  "crossingId": "<uuid-v4>",
  "confidence": 0.0
}
```

Este objeto se pasa a la función `window.brotherPet.onExitEvent(event)` si está definida. El contrato es provisional; se fija antes de la integración con AWS.

### 3.5 Hosting para prueba HTTPS

La página debe servirse por HTTPS para que `getUserMedia` funcione. Las opciones están abiertas (ver §4).

---

## 4. Decisiones técnicas pendientes

Las decisiones iniciales se registran abajo. Los parámetros son hipótesis para probar; no hace falta esperar mediciones del Huawei para escribir la primera implementación.

### Resolución inicial de revisión

- D-01/D-02: comenzar con COCO-SSD `lite_mobilenet_v2` y TensorFlow.js. La documentación oficial lo describe como la variante más pequeña y rápida y su catálogo incluye `dog`. Código del repositorio bajo Apache-2.0. Registrar versiones exactas, procedencia/licencia de los pesos y bytes de descarga antes de incorporar el artefacto; tamaño y rendimiento aún no comprobados. Usar WebGL si inicializa; CPU como alternativa visible, sin prometer rendimiento equivalente.
- D-03: supresión inicial de 5 segundos por track, ajustable. Añadir una banda de histéresis para evitar cruces por oscilación sobre la línea. Validar este valor con pruebas.
- D-04: asociación uno a uno por distancia de centroides, con límite de distancia normalizado. IoU es solapamiento de cajas, no distancia de centroide. No inferir cruces tras pérdida de seguimiento. Comprobar también que la trayectoria cruza el segmento configurado, no solo su prolongación infinita.
- D-05: objetivo de hosting AWS Amplify por HTTPS; configuración y prueba desde el Huawei pendientes. No desplegar durante la implementación local.
- D-06: AudioContext activado o reanudado dentro del gesto de iniciar vigilancia; botón para probar alarma y aviso visible si el audio no puede habilitarse.
- D-07: conservar contrato provisional para este flujo. Al iniciar integración AWS se completará identificación de dispositivo, validación y permisos.
- Cambiar la línea o dirección reinicia el seguimiento para evitar eventos causados por la configuración.
- Pausar vigilancia si la página deja de estar visible y mostrar el estado; no afirmar que vigila con pantalla bloqueada.

Referencias: https://github.com/tensorflow/tfjs-models/tree/master/coco-ssd · https://github.com/tensorflow/tfjs-models/blob/master/LICENSE · https://github.com/tensorflow/tfjs-models/blob/master/coco-ssd/src/classes.ts

La tabla siguiente conserva las alternativas consideradas por Kiro como historial de diseño; esta resolución define el punto de partida.

| # | Decisión | Opciones conocidas | Criterio de elección |
|---|----------|--------------------|----------------------|
| D-01 | **Modelo de detección** | YOLOv8n (ONNX/TFJS), MobileNet SSD (TFJS), COCO-SSD vía TF.js, Ultralytics YOLO en ONNX Runtime Web | Verificar: licencia (Apache 2 / MIT), tamaño del archivo `.wasm`/`.bin`, clases incluidas (debe incluir "dog"/perro), latencia en CPU móvil. Informar antes de incorporar. |
| D-02 | **Framework de inferencia** | TensorFlow.js (CPU/WebGL), ONNX Runtime Web (WASM/WebGL) | Compatibilidad con Chromium de Huawei; presencia de WebGL; tamaño del bundle. |
| D-03 | **Ventana de supresión de duplicados** | 3 s, 5 s, basada en ausencia del ID | Debe elegirse empíricamente en la prueba; valor inicial por acordar. |
| D-04 | **Algoritmo de tracking** | Distancia de centroide entre fotogramas (IoU), tracker simple por distancia euclidiana | Complejidad vs. robustez en un dispositivo con recursos limitados. |
| D-05 | **Hosting HTTPS para prueba** | localhost con certificado autofirmado, ngrok, Vercel/Netlify gratis, AWS Amplify | Rapidez para iterar; acceso desde el Huawei en la misma red o por internet. |
| D-06 | **Formato de alarma audible** | `AudioContext` + oscilador, archivo `.mp3` cargado localmente | El autoplay de audio en móvil requiere un gesto previo del usuario; verificar con el modelo de permisos de Chromium Huawei. |
| D-07 | **Contrato definitivo del evento de salida** | Ver §3.4 (provisional) | Se fija antes de integrar AWS; no bloquea este flujo. |

---

## 5. Tareas

Cada tarea tiene un criterio de aceptación (CA) verificable. Las tareas están ordenadas por dependencia, no por prioridad absoluta.

### T-01 · Elegir y documentar el modelo

**Descripción:** Evaluar las opciones de D-01 y D-02. Registrar nombre, versión, URL de descarga, tamaño, licencia, clases disponibles y requisitos de ejecución.  
**CA:** Existe un documento (o sección en este archivo) con la tabla completa. La licencia es compatible con uso en prototipo público. No se ha descargado ni incluido código aún.

### T-02 · Configurar hosting HTTPS

**Descripción:** Elegir el método de D-05 y dejar documentado el procedimiento para acceder desde el Huawei.  
**CA:** Un archivo HTML vacío servido por HTTPS es accesible desde el navegador del Huawei Mate 50 Pro. Se documenta el método exacto.

### T-03 · CameraModule

**Descripción:** Implementar inicio/stop de cámara, selección trasera, renderizado en `<video>` y manejo de errores de permiso.  
**CA:**
- El botón inicia y detiene la cámara.
- La cámara trasera se activa por defecto; si no existe, se activa la frontal y aparece un aviso.
- Si se deniega el permiso, se muestra un mensaje de error en pantalla (no una excepción sin manejar).
- Probado en el Huawei: se indica explícitamente si la prueba es en el dispositivo real o en escritorio.

### T-04 · LineConfig

**Descripción:** Permitir al usuario dibujar o reposicionar una línea recta sobre el fotograma y marcar cuál lado es el exterior.  
**CA:**
- La línea se muestra superpuesta al fotograma.
- El usuario puede moverla o redefinirla.
- El lado exterior queda almacenado como parámetro del módulo.
- El estado persiste mientras la sesión está activa.

### T-05 · Detector

**Descripción:** Integrar el modelo elegido en T-01 y exponer una función `detect(frame) → [{bbox, score, class}]`.  
**CA:**
- El estado del modelo (cargando / listo / error) se muestra en pantalla.
- En un fotograma de prueba con un perro visible, la función devuelve al menos una detección con `class == "dog"` y `score > umbral acordado`.
- En un fotograma sin perro, la función devuelve una lista vacía.
- Ningún fotograma se envía fuera del dispositivo.

### T-06 · Tracker

**Descripción:** Asignar IDs temporales a detecciones entre fotogramas usando el algoritmo de D-04.  
**CA:**
- Un perro que permanece en cuadro mantiene el mismo ID durante al menos 10 fotogramas consecutivos con detección continua.
- Cuando una detección desaparece, su ID se descarta; no se reasigna automáticamente al primer objeto nuevo.
- El módulo no mantiene estado entre sesiones (inicio/stop reinicia los IDs).

### T-07 · CrossingDetector

**Descripción:** Evaluar cruce de línea y dirección usando la trayectoria del Tracker y la configuración de LineConfig.  
**CA:**
- Perro cruzando de interior a exterior: se emite exactamente un evento de salida.
- Perro cruzando de exterior a interior: no se emite evento de salida.
- Persona cruzando (clase ≠ dog): no se emite evento de salida.
- Tras un cruce de salida, el mismo ID no genera un segundo evento durante la ventana de supresión.
- Si el seguimiento se pierde antes del cruce, no se emite evento.

### T-08 · AlarmModule

**Descripción:** Reproducir una alarma audible al recibir un evento de salida.  
**CA:**
- La alarma suena al detectar la primera salida.
- La alarma no suena al detectar una entrada o un falso positivo de dirección.
- El audio funciona en el Huawei tras un gesto previo del usuario (cumple con el modelo de permisos de autoplay); si no funciona sin gesto, se documenta el comportamiento y se propone una solución.

### T-09 · EventLog y punto de integración

**Descripción:** Registrar eventos en memoria y exponer `window.brotherPet.onExitEvent`.  
**CA:**
- Cada evento de salida aparece en un listado en pantalla con hora ISO-8601 e identificador único.
- `window.brotherPet.onExitEvent` recibe el objeto del evento en el formato de §3.4.
- El log se borra al detener la cámara o al recargar la página (no persiste en disco).

### T-10 · Prueba de integración del flujo completo

**Descripción:** Ejecutar las cinco pruebas de PLAN.md en el Huawei Mate 50 Pro.  
**CA:**
- Persona cruzando sin perro: sin evento de perro.
- Perro dentro, sin cruzar: sin evento de salida.
- Perro cruzando hacia fuera: exactamente un evento de salida y alarma.
- Perro cruzando hacia dentro: sin evento de salida.
- Cruce doble rápido: un solo evento (duplicado suprimido).
- Se registran tiempos de carga del modelo y latencia de inferencia por fotograma.
- Los resultados se publican diferenciando "probado en Huawei" de "pendiente de prueba en Huawei".

---

## 6. Qué no hacer hasta cerrar este flujo

- No integrar API Gateway, Lambda, DynamoDB ni ningún servicio AWS.
- No añadir registro de usuarios ni autenticación.
- No implementar avisos a un segundo dispositivo.
- No transmitir ni almacenar video fuera del dispositivo.
- No entrenar ni ajustar modelos.

---

*Próximo paso: resolver D-01 y D-02 (modelo y framework) antes de comenzar T-03.*
