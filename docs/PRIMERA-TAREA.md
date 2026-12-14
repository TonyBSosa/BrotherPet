# Primera tarea: cámara y detección local

Usar este alcance primero en Kiro para revisar requisitos y preparar la implementación. Si las bases permiten apoyo adicional, transferir a Antigravity solo la implementación acotada. Evitar que ambas herramientas editen los mismos archivos simultáneamente.

## Encargo

Construye el primer flujo de brotherPet: teléfono fijo → cámara → perro cruza una línea hacia fuera → alarma local.

Objetivo de prueba: Huawei Mate 50 Pro, navegador móvil, página HTTPS en primer plano. Usa una aplicación web pequeña y un detector preentrenado compatible con navegador que incluya la clase perro. Antes de incorporar un modelo, informa su licencia, tamaño y requisitos de ejecución. No entrenes modelos.

La pantalla debe permitir iniciar/detener cámara, elegir la trasera, configurar una línea y el lado exterior, visualizar detecciones y mostrar el estado del modelo. Conserva el estado temporal necesario para distinguir cruce, dirección y alertas duplicadas. Si se pierde el seguimiento, evita inferir una salida solo porque el perro desaparece.

Mantén las inferencias y el video en el dispositivo. No añadas backend, cuentas, servicios Google, llamadas a modelos generativos, transmisión remota ni carga de imágenes. Descarga del modelo y dependencias debe quedar documentada.

Expón un punto de integración para un evento de salida; el contrato definitivo se acordará antes de integrar AWS. Por ahora muestra eventos locales con hora e identificador.

Entrega código ejecutable, instrucciones breves, dependencias/licencias, limitaciones y pasos para probar por HTTPS. Distingue resultados comprobados de pendientes de prueba en el Huawei. No declares validado el dispositivo mediante una prueba de escritorio.

Pruebas esenciales: persona cruzando, perro sin cruzar, salida, entrada y ausencia de duplicados. Mide tiempos; no garantices latencias sin resultados.
