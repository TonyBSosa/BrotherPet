# brotherPet · Guion de grabación

Duración objetivo de 4 minutos y 40 segundos con pausas. Lee solo los párrafos. Las líneas en cursiva son indicaciones de grabación.

## 0:00 · Portada

*Empieza mirando a cámara. Deja visible la portada.*

Hola, soy Tony. Imagínense que estoy en otra parte de la casa y alguien deja la puerta abierta. Si mi perro se sale, ¿cómo me entero sin tener que estar viendo una cámara todo el día?

Esa es la idea de brotherPet. Dejo un teléfono vigilando la puerta y el otro me avisa cuando mi perro sale.

## 0:25 · Así detecta cuando cruza la puerta

*Pulsa Reiniciar en la simulación. Señala la línea y luego el recuadro.*

Esta es una simulación para que se entienda qué estamos buscando. Fíjense en la línea roja. Yo decido dónde ponerla y cuál de los dos lados es afuera.

La inteligencia artificial me dice dónde está el perro en cada imagen. Pero ¿cómo sé si está entrando o saliendo?

Sigo el centro de ese recuadro de una imagen a la siguiente y comparo de qué lado de la línea estaba y dónde está ahora.

## 1:05 · Configuración, beneficios y privacidad

*Baja por los tres pasos. Haz una pausa en Privacidad.*

Para montarlo en casa, abro la página en el teléfono que voy a dejar fijo, le doy permiso de cámara y marco la puerta con dos toques. Si ya tengo un teléfono que me sirve, me ahorro comprar una cámara dedicada.

Si dejo una cámara apuntando al interior de mi casa, ¿a dónde van a parar esas imágenes?

## 1:35 · Inteligencia local. Conexión en la nube.

*Recorre el diagrama de izquierda a derecha. Detente en cada bloque mientras hablas.*

Aquí, en el primer teléfono, es donde se analiza el video. Uso TensorFlow.js para ejecutar en el navegador un modelo ya entrenado que se llama COCO-SSD. Una vez que el teléfono descarga el modelo, puede reconocer al perro localmente.

Para que la pantalla siga respondiendo mientras se analizan las imágenes, separé ese trabajo de la interfaz usando un Web Worker.

Entonces, ¿qué le mando a AWS? Piensen en un mensaje que dice “el perro salió a las cuatro y diez”. Para avisarme de eso no hace falta mandar una foto ni transmitir video.

*Señala los nombres de los servicios, sin abrir otra página.*

La página que están viendo está publicada en AWS Amplify. Cuando ocurre una salida, API Gateway recibe el aviso. Una función Lambda verifica que la sesión sea válida y guarda el evento en DynamoDB.

Del otro lado, el teléfono del cuidador consulta cada dos segundos si hay novedades. Si encuentra una salida nueva, hace sonar la alarma.

## 2:40 · Los dos modos y los ajustes

*Pulsa Empieza a proteger a tu mascota. Entra en Modo Cámara y abre el engranaje antes de iniciar.*

Si esta puerta ocupa solo una parte de la imagen, puedo concentrar el análisis cerca de la línea. También puedo analizar la imagen completa.

Y aquí decido cuánto quiero que suene la alarma. Puedo elegir tres segundos, cinco o dejarla sonando hasta que detecte que el perro regresó.

*Cierra los ajustes. Muestra el inicio de la vigilancia y luego el formulario del cuidador. Oculta los dígitos si el código sigue activo.*

Cuando empieza la vigilancia, la cámara genera un código de ocho dígitos. Lo escribo en el segundo teléfono, en Modo Cuidador. Dura cinco minutos y solo se puede usar una vez. Cuando detengo la vigilancia, se termina el acceso.

## 3:25 · Prueba real

*Inserta la grabación del perro y los teléfonos. Sincroniza las frases con lo que se ve. No muestres una vinculación antigua.*

Ahora sí, esta es la prueba que grabé con el Huawei y el Samsung. Fíjense en la puerta y escuchen lo que pasa cuando cruza.

*Deja sonar la alarma dos o tres segundos sin hablar.*

Ahí está. Y fíjense en lo que pasa cuando vuelve. El sistema confirma el regreso y queda listo para la siguiente salida.

## 3:50 · Desarrollo y cierre

*Muestra brevemente docs/SPEC-FLUJO-1.md y el resultado de las pruebas. Vuelve a cámara.*

Usé Kiro para definir el flujo de detección y los criterios de prueba. Por ejemplo, si el perro se queda afuera, ¿cómo evito que cada imagen genere otra alarma? Ese es uno de los casos que tuve que resolver. El proyecto tiene 37 pruebas automatizadas.

Hoy hay una limitación importante. Los dos teléfonos tienen que mantener la página abierta y en primer plano.

Lo que me gusta de este proyecto es que puedo dejar un teléfono vigilando la puerta y enterarme de lo que pasó sin tener que transmitir imágenes de mi casa. Eso es brotherPet. Gracias.
