# Guión de video — brotherPet

Guía actualizada para el flujo vigente. El video de entrega ya fue preparado; esta estructura sirve como referencia para futuras grabaciones. Ver [estado de entrega](ENTREGA.md).

Duración objetivo de una nueva grabación: 3–4 minutos. Máximo de entrega: 5 minutos.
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
3. Esperar a que termine de preparar cámara y detector. Revisar el motor en los ajustes si hay problemas.
4. Pulsar "Ajustar límite", tocar dos puntos sobre la imagen y comprobar la flecha EXTERIOR.
5. Invertir el lado si hace falta y pulsar "Guardar límite". Para el segundo teléfono, mostrar la vinculación con el código de ocho dígitos, de un uso y cinco minutos de vigencia. No mostrar un código activo en una publicación.

Narrar mientras se hace, señalando lo que muestra la pantalla.

---

### 1:15–2:15 · Salida y retorno (60 s)

Distinguir claramente en el video y en la narración si se muestra un perro real o una prueba con detecciones simuladas. No sustituir al perro por una persona y presentarlo como una prueba de detección de perro.

**Escena de salida (perro real o simulación declarada):**  
El perro cruza la línea de interior a exterior. Mostrar:
- El recuadro sobre el perro.
- El cruce de la línea.
- La alarma sonando con la duración elegida: 3 segundos, 5 segundos o hasta detectar el regreso. También puede silenciarse manualmente.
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

> "La aplicación se sirve desde AWS Amplify Gen 3 por HTTPS. La cámara envía eventos pequeños de salida y regreso y señales de actividad a API Gateway y Lambda. DynamoDB guarda los eventos con un TTL de siete días; su eliminación posterior es asíncrona. El segundo teléfono se vincula con un código y consulta los eventos cada dos segundos, sin recibir imágenes ni video."

---

### 2:50–3:20 · Privacidad y límites (30 s)

> "Ningún fotograma sale del teléfono. El modelo preentrenado se descarga y se ejecuta localmente; la descarga puede repetirse si el navegador no lo conserva en caché. No hace falta crear una cuenta. AWS sí guarda eventos de detección y registros temporales de acceso, pero no fotografías ni video."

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
- No afirmar que todas las alarmas duran cuatro segundos: la duración es configurable y el modo hasta regreso mantiene pulsos hasta que se confirme el retorno o se silencie.
- No afirmar que el retorno se detecta automáticamente si el perro sale del encuadre sin ser visto volviendo al interior.
- No afirmar que cada commit genera automáticamente una URL de preview en Amplify.
- No presentar como validado en el Huawei ningún resultado obtenido solo en escritorio.

---

## Checklist antes de grabar

- [ ] La URL de preview o producción responde por HTTPS.
- [ ] El modelo carga sin errores en el Huawei.
- [ ] La alarma suena al activar/probar el sonido en la cámara y al pulsar "Probar sonido" en el cuidador.
- [ ] La línea se traza con dos toques en la pantalla.
- [ ] Un cruce de salida con perro real genera exactamente un evento.
- [ ] Una entrada no genera alarma de salida; un regreso confirmado después de una salida puede generar el evento `dog_return` para silenciar al cuidador.
- [ ] El retorno se confirma con el perro visible en el interior (no solo por desaparición del encuadre).
- [ ] La grabación no supera 5 minutos.
- [ ] Si alguna escena usa detecciones simuladas, se declara explícitamente en la narración.
- [ ] Una nueva grabación distingue las pruebas físicas ya registradas de cualquier comprobación que se esté realizando ahora; no convierte mediciones de escritorio en resultados del Huawei.
