# Guión de video — brotherPet

Duración objetivo: 3–4 minutos. Máximo permitido: 5 minutos.  
Grabar en el Huawei Mate 50 Pro siempre que sea posible. Si alguna parte se graba en escritorio, decirlo en voz alta.

---

## Estructura

### 0:00–0:35 · Problema (35 s)

Mostrar la puerta o el espacio que se quiere vigilar. Narrar sin exagerar:

> "Un teléfono viejo, una puerta sin vigilar y un perro curioso. brotherPet convierte ese teléfono en una cámara local que avisa cuando el perro cruza hacia afuera, sin instalar apps, sin cuentas, sin enviar video a ningún servidor."

No usar frases como "nunca más perderás a tu perro" ni precisiones de detección sin haberlas medido.

---

### 0:35–1:15 · Configuración (40 s)

1. Abrir la URL del panel en el Huawei por HTTPS.
2. Pulsar "Iniciar vigilancia" — mostrar que el navegador pide permiso de cámara.
3. Ver el estado del modelo: "Cargando modelo…" → "Listo (WebGL)" o "Listo (CPU)".
4. Tocar dos puntos para trazar la línea sobre la imagen.
5. Indicar cuál lado es el exterior.

Narrar mientras se hace, señalando lo que muestra la pantalla.

---

### 1:15–2:15 · Salida y retorno (60 s)

Distinguir claramente en el video y en la narración si se muestra un perro real o una prueba con detecciones simuladas. No sustituir al perro por una persona y presentarlo como una prueba de detección de perro.

**Escena de salida (perro real o simulación declarada):**  
El perro cruza la línea de interior a exterior. Mostrar:
- El recuadro sobre el perro.
- El cruce de la línea.
- La alarma sonando (dura aproximadamente 4 segundos; no es continua).
- El evento registrado en la lista con hora.

Si se usa una grabación de escritorio con detecciones controladas, decirlo en voz alta: "Esta parte se grabó con detecciones simuladas; la prueba con perro real en el Huawei está pendiente / fue confirmada el [fecha]."

**Escena de retorno:**  
El perro vuelve al interior y el detector lo confirma con al menos dos detecciones en ese lado. Mostrar que la alarma se silencia y el estado cambia a "INTERIOR. Listo para detectar otra salida." Aclarar: si el perro desaparece del encuadre sin que el detector confirme el retorno, el sistema no lo registra como retorno y no rearma automáticamente.

**Escena de no-evento:**  
Mostrar que sin un perro detectado no se genera evento. No es necesario ni recomendable usar una persona para ilustrar este caso; basta con mostrar la pantalla sin detecciones activas.

No afirmar tiempos de respuesta exactos a menos que se hayan medido en este dispositivo. La frecuencia de análisis de imágenes depende del hardware; no hay una cifra fija.

---

### 2:15–2:50 · Papel real de AWS (35 s)

Mostrar el envío de eventos entre ambos teléfonos (Huawei en Modo Cámara → Samsung A56 en Modo Cuidador) y la URL HTTPS en Amplify.

> "La aplicación se sirve desde AWS Amplify Gen 3 por HTTPS. Cuando ocurre una salida o un retorno, el teléfono cámara envía únicamente un evento JSON pequeño a Amazon API Gateway y AWS Lambda, que lo guarda en Amazon DynamoDB con expiración automática de 7 días. El segundo teléfono en Modo Cuidador consulta ese historial y reproduce la alarma sin recibir ninguna imagen ni video."

---

### 2:50–3:20 · Privacidad y límites (30 s)

> "Ningún fotograma sale del teléfono. El modelo se descarga desde la CDN de TensorFlow y corre localmente; la descarga puede repetirse si el navegador no lo tiene en caché. No hay cuenta, no hay perfil, no hay historial en la nube."

Mencionar un límite real:

> "La vigilancia se pausa si la pestaña queda en segundo plano. El teléfono debe estar en primer plano. No está pensado para prevenir escapes, sino para avisar."

---

### 3:20–3:45 · Cierre (25 s)

> "brotherPet, un prototipo de impacto social construido con AWS Amplify y Kiro durante el hackatón de Código Facilito."

Mostrar el repositorio en GitHub o la página de presentación.

---

## Lo que no decir

- No afirmar precisión de detección sin haberla medido en el dispositivo real.
- No decir que el modelo fue entrenado por el equipo.
- No prometer notificaciones con la pantalla bloqueada o la pestaña cerrada en el teléfono cuidador.
- No prometer que el sistema previene escapes o identifica perros individualmente.
- No usar "inteligencia artificial de AWS" para referirse a COCO-SSD; es un modelo externo servido localmente.
- No sustituir al perro por una persona y presentarlo como prueba de detección canina.
- No decir que la alarma es continua; dura aproximadamente 4 segundos por ciclo.
- No afirmar que el retorno se detecta automáticamente si el perro sale del encuadre sin ser visto volviendo al interior.
- No afirmar que cada commit genera automáticamente una URL de preview en Amplify.
- No presentar como validado en el Huawei ningún resultado obtenido solo en escritorio.

---

## Checklist antes de grabar

- [ ] La URL de preview o producción responde por HTTPS.
- [ ] El modelo carga sin errores en el Huawei.
- [ ] La alarma suena después de un toque en "Probar alarma".
- [ ] La línea se traza con dos toques en la pantalla.
- [ ] Un cruce de salida con perro real genera exactamente un evento.
- [ ] Un cruce de entrada no genera evento.
- [ ] El retorno se confirma con el perro visible en el interior (no solo por desaparición del encuadre).
- [ ] La grabación no supera 5 minutos.
- [ ] Si alguna escena usa detecciones simuladas, se declara explícitamente en la narración.
- [ ] La validación completa del flujo en el Huawei con perro real está pendiente de registrar.
