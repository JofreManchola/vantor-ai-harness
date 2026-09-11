# Talk Vantor — Codefest Ad Astra 2026

**Título oficial de la charla** (usar exactamente este, es el de la agenda del evento):

> ¿Y si la IA pudiera ver la tierra, más allá del Prompt? Arquitectura de un AI Harness Robusto usando Vantor Hub

- Event info: https://sistemas.uniandes.edu.co/codefest/2026/ (detalle completo en [`event-info.md`](./event-info.md))
- Docs de Vantor Hub: https://developers.maxar.com/docs/
  (`developers.vantor.com` redirige a esa URL; la canónica sigue siendo la de maxar)

## Goals

- Cómo usar Vantor con IA
- Usar las Vantor Hub APIs → ver [`docs/vantor-hub-vs-api.md`](./docs/vantor-hub-vs-api.md)
- Mostrar un harness que permita desarrollar una app web GIS sencilla
- Desarrollar un visor GIS con IA → **Mirador** (ver [`specs/001-mirador/`](./specs/))

## Schedule

- Viernes 11 de septiembre, 18:00–19:00, virtual (Zoom, con transmisión y grabación)
- **Sin espacio para preguntas** → presupuesto de contenido: **50 minutos de presentación**
- Es la última charla del ciclo completo de conferencias

## My profile (así me presentarán en la charla)

Jofre Manchola es Ingeniero Electrónico de la Universidad Distrital Francisco José de Caldas y Magíster en Ingeniería de Información de la Universidad de los Andes. Su trayectoria combina más de una década de experiencia en sistemas de información geográfica y desarrollo de software en proyectos internacionales. Parte de su trabajo reciente se ha enfocado en la construcción de harnesses de IA para acelerar el desarrollo de software.

## Requirements

Los requerimientos no están ordenados por orden de ejecución. Estado: `[x]` resuelto · `[~]` en curso · `[ ]` pendiente.

### Investigación y contexto

- [x] Entender todo sobre el evento: fecha, lugar, público, duración → [`event-info.md`](./event-info.md)
- [x] Entender la diferencia entre Vantor y Maxar → [`docs/vantor-vs-maxar.md`](./docs/vantor-vs-maxar.md)
- [x] Entender la diferencia entre las Vantor APIs y el Vantor Hub → [`docs/vantor-hub-vs-api.md`](./docs/vantor-hub-vs-api.md)
- [x] Entender cómo funcionan las Vantor Hub APIs → [`docs/vantor-hub-vs-api.md`](./docs/vantor-hub-vs-api.md)
- [x] ¿Qué hace diferente a Vantor del resto del mercado? ¿Cuál es su oferta de valor? → [`docs/vantor-value.md`](./docs/vantor-value.md)
- [x] Necesito expertos en Vantor, Maxar, arquitectura de harness, ingeniería de software, arquitectura GIS y UX/UI
      → resueltos como **subagentes del harness** en [`.devin/agents/`](./.devin/agents/), no como personas

### Construcción

- [x] Crear un harness para Vantor → [`.devin/`](./.devin/) + [`docs/harness.md`](./docs/harness.md)
- [x] Crear una app web GIS que aproveche las capacidades de Vantor, desarrollada **por** el harness → **Mirador**
- [x] Elaborar los slides → reveal.js, en [`apps/slides/`](./apps/)
- [x] Desplegar en un servicio gratuito, con la app GIS y los slides accesibles en vivo → Vercel
      (`vantor-ai-harness.vercel.app` — `/api/health` reporta `mode: live`)

### Convenciones

- Los slides en español de Colombia, con los anglicismos técnicos que se usan de verdad
- El código en inglés
- La documentación en inglés (los documentos de contexto de la charla quedan en español)
- El repositorio contiene la documentación y los hechos resueltos: decisiones de diseño,
  arquitectura, diferencia entre Vantor y Maxar → [`docs/`](./docs/)

## Características del harness

El harness es el **conjunto de agentes, skills, tools y hooks** que definen el comportamiento del
sistema agéntico. Es la base sobre la que se construye la app GIS, no una app independiente.

- **SDD (Spec-Driven Development)**: se conserva. Especificaciones versionadas en [`specs/`](./specs/)
- **Validación de tareas completas**: verificación **cross-provider real**. El agente que implementa
  y el que verifica corren en **proveedores distintos** (`model:` fijado por subagente), porque un
  modelo no debe ser su propio juez. Detalle y comparación con CPVD / CPD / multi-model
  cross-checking en [`docs/harness.md`](./docs/harness.md)
- **Medición de consumo de tokens**: ⚠️ **no es accesible** desde el CLI, que no expone el conteo.
  Se sustituye por telemetría real vía hooks (llamadas por herramienta, duración, tasa de PASS de
  verificación) en JSONL. Los tokens crudos quedan como *follow-up* en [`docs/roadmap.md`](./docs/)
- **Reducir el costo manteniendo calidad**: modelo caro solo para arquitectura y verificación;
  modelo barato para exploración e implementación rutinaria. Se fija por subagente
- **OpenCode**: no se usa como runtime de verificación (duplicaría la superficie de fallo sin
  agregar capacidad). Sí se usa de otra forma: el harness se diseña **portable** para correr sobre
  OpenCode + OpenChamber, que es la alternativa libre para quien no tenga Devin, Cursor o Claude
  Code → [`docs/harness-on-opencode.md`](./docs/)
- **Mecanismo de documentación**: skill `/document`
- **Mecanismo de despliegue**: skill `/ship`
- **Auto-contenido**: sin backend SaaS propio y sin dependencias circulares. Todo vive en el repo y
  corre local. Los proveedores de modelo son enchufables. Todos los servicios externos que sí se
  usan están declarados en [`docs/external-services.md`](./docs/external-services.md)
- Fácil de usar y entender, escalable, mantenible, seguro, portable y open source
- Arquitecturas probadas: puertos y adaptadores para la app; configuración-como-código para el harness

## Notas de proyecto

- El directorio raíz es `vantor-ai-harness`, alojado en GitHub
- Todo el proyecto está contenido en este directorio raíz
- Gestor de paquetes: **pnpm** (ver [`docs/adr/0001-package-manager-pnpm.md`](./docs/adr/0001-package-manager-pnpm.md) para el porqué; npm no es la opción segura por defecto)
