# brotherPet

Prototipo web para reutilizar un teléfono como cámara fija, detectar cuándo un perro cruza o entra en la zona exterior y avisar al cuidador en un segundo teléfono mediante AWS, manteniendo el procesamiento de video 100% local en el dispositivo.

**Demo en producción (HTTPS):** https://brotherpet.amplify.app  
**Presentación:** https://brotherpet.amplify.app/presentacion/

## Qué hace (versión 0.3.0)

- **Detección local sin subir video:** ejecuta COCO-SSD (`MobileNet V2` por defecto, con opción `Lite V2`) dentro de un **Web Worker** usando **WebGL2 (`OffscreenCanvas`)** o **WASM** automático, transferencia `ImageBitmap` y recorte **ROI** centrado en la línea.
- **Línea y zona configurables:** arranca con **EXTERIOR arriba** e **INTERIOR abajo**, permite trazar manualmente cualquier línea con 2 toques (`Configurar línea`), invertir el lado exterior (`Cambiar lado exterior`) o usar los 4 atajos de dirección.
- **Alarma y retorno:** alerta al cruzar `INTERIOR → EXTERIOR` o al permanecer 2 cuadros en la zona `EXTERIOR`, evita duplicados, reconoce el retorno con 2 detecciones en `INTERIOR`, silencia la alarma y rearma para nuevas salidas.
- **Aviso al cuidador en AWS:** el teléfono **Cámara** envía señales de actividad y eventos JSON mínimos (`dog_exit` / `dog_return`) a **Amazon API Gateway + AWS Lambda + Amazon DynamoDB** (con cola offline en memoria durante la sesión y TTL de 7 días). El segundo teléfono en **Modo Cuidador** se vincula con un código de un solo uso válido por cinco minutos. Consulta el historial cada 2 s y reproduce la alarma.

## Arquitectura implementada

```text
Teléfono Cámara (Huawei Mate 50 Pro)
  └─ Cámara 720p → Recorte ROI → Web Worker (TF.js COCO-SSD MobileNet V2, WebGL/WASM)
       └─ Alarma local (Web Audio) + Cola offline → POST /events (JSON mínimo)
                                                       │
                                                       ▼
AWS (us-east-2)
  ├─ AWS Amplify Gen 3 (hosting HTTPS estático)
  ├─ Amazon API Gateway HTTP API (brotherpet-api)
  ├─ AWS Lambda nodejs20.x (brotherpet-events-api)
  └─ Amazon DynamoDB (brotherpet-events, PAY_PER_REQUEST, TTL 7 días)
                                                       │
                                                       ▼
Teléfono Cuidador (Samsung A56)
  └─ Modo Cuidador → POST /events (read) (cada 2 s) → Alarma remota + Historial
```

Ver también [diagrama de arquitectura](docs/arquitectura.mmd).

## Ejecutar localmente

Requiere Node.js y npm.

```sh
npm ci
npm run dev
```

Para pruebas de calidad y compilación:

```sh
npm run typecheck
npm test
npm run build
```

La cámara funciona en `localhost`; en teléfonos físicos requiere origen HTTPS confiable (provisto por AWS Amplify Gen 3).

## Documentación y contribución de Kiro

- [Contribución real de Kiro](docs/KIRO-CONTRIBUCION.md)
- [Especificación del flujo 1 (Kiro)](docs/SPEC-FLUJO-1.md)
- [Guión de demo](docs/GUION-DEMO.md)
- [Checklist de entrega](docs/ENTREGA.md)
- [Diagnóstico y mejoras de detección/tracking](docs/DIAGNOSTICO-MEJORAS.md)

## Validación y limitaciones

- **Pruebas automatizadas:** `npm test` (37 pruebas unitarias y de integración), `npm run typecheck` y `npm run build` aprobados.
- **Pruebas físicas reales:** validado en **Huawei Mate 50 Pro** (cámara) y **Samsung A56** (cámara y modo cuidador) con salida, alarma en ambos teléfonos, historial en DynamoDB y silencio al retorno.
- **Limitaciones honestas:**
  - La vigilancia en Cámara y la escucha en Cuidador requieren que la pestaña esté abierta en primer plano con pantalla activa; si se bloquea el teléfono o pasa a segundo plano, el navegador pausa audio, cámara y consultas.
  - El detector usa modelo preentrenado (no identifica perros individuales) y depende de iluminación/ángulo razonables; el contraluz extremo reduce la tasa de detección.
  - Prototipo de apoyo al cuidado de mascotas; no sustituye barreras físicas ni previene escapes por sí solo.
