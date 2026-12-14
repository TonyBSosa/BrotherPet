# Encargo para Kiro: presentación y entrega

Lee README.md y docs/TRABAJO-PARALELO.md. Trabaja en codex/kiro-entrega y su worktree. No cambies la rama de Hackaton ni reconstruyas la app.

## Objetivo

Preparar una presentación útil y honesta de brotherPet mientras Codex estabiliza detección e integración. Tu contribución debe producir archivos reales y conservar evidencia del trabajo de Kiro.

## Archivos permitidos

- public/presentacion/index.html y recursos propios dentro de public/presentacion/
- docs/ENTREGA.md
- docs/GUION-DEMO.md
- docs/arquitectura.mmd
- docs/KIRO-CONTRIBUCION.md

## Entregar

1. Página estática responsive en español, sin dependencias, que explique problema, teléfono reutilizado, procesamiento local y funcionamiento. Enlace relativo `/` para abrir el panel. No solicites cámara ni datos personales desde la presentación. No uses imágenes privadas ni recursos de licencia dudosa.
2. Checklist de entrega: categoría propuesta Impacto social (por confirmar con Tony), título, descripción, demo, GitHub público, integrantes por completar y video único máximo cinco minutos según el transcript registrado. Distinguir lo verificado de requisitos pendientes de revisar en el formulario/canal oficial. Fuente: https://codigofacilito.com/aws/hackathon.
3. Guion de video de 3–4 minutos, dejando margen bajo cinco: problema, configuración, salida/retorno, papel real de AWS, privacidad y límites. No inventar precisión ni tiempos de respuesta.
4. Diagrama Mermaid del estado implementado: navegador con cámara/modelo/tracking/alerta local, servido por Amplify Gen 3 preview. API Gateway, Lambda, DynamoDB y aviso remoto están propuestos, no implementados: separarlos visualmente como futuro. No presentar COCO-SSD como un servicio de IA de AWS ni un modelo entrenado por nosotros.
5. Registro de contribución Kiro con archivos realmente creados y decisiones, sin inventar historial, capturas ni métricas.

Contexto: detector preentrenado; video no transmitido ni grabado en el flujo actual; modelo se descarga de un origen externo; la página necesita cámara permitida y primer plano. No garantiza prevenir escapes ni identificar individuos. Estados de validación disponibles en docs/QA-0.1.5.md y docs/PRUEBA-HUAWEI.md.

No edites README.md, index.html raíz, src/, tests/, scripts/, package*.json, amplify.jsonc ni otros docs. No añadas dependencias, autenticación o backend. No publiques, despliegues ni hagas push/merge. No inicies servidores persistentes.

Haz un único commit local. Informa hash, archivos creados, verificaciones y campos que Tony debe completar. Mantén el informe breve.
