# Talk Vantor

Talk title: ¿y si la IA pudiera verla tierra, más allá del Prompt? Arquitectura de un AI Harness Robusto usando Vantor Hub

- Event info: https://sistemas.uniandes.edu.co/codefest/2026/
- Maxar docs: https://developers.maxar.com/docs/

## Goals:

- Cómo usar Vantor con IA
- Usar el Vantor API o Vantor Hub (no sé cuál es la diferencia)
- Entender la difernecia entre Vantor API y Vantor Hub
- Mostrar un Harness que permita desarrollar una app web GIS sencilla
- Desarrollar un visor GIS con IA

## Schedule:

- 11 sep 1800h
- Virtual

## My profile: (Así me presentarán en la charla)

Jofre Manchola es Ingeniero Electrónico de la Universidad Distrital Francisco José de Caldas y Magíster en Ingeniería de Información de la Universidad de los Andes. Su trayectoria combina más de una década de experiencia en sistemas de información geográfica y desarrollo de software en proyectos internacionales. Parte de su trabajo reciente se ha enfocado en la construcción de harnesses de IA para acelerar el desarrollo de software.

## Requirements: (Los requerimientos no están ordenados por orden de ejecución, se pueden ejecutar en paralelo o en el orden que tenga sentido pero todos son necesarios)

- Necesito entender todo sobre el evento: fecha, lugar, público, duración, etc. Con el objetivo de establecer el tono y el contenido de la presentación
- Necesito entender la diferencia entre Vantor y Maxar
- Necesito a un experto en Vantor
- Necesito a un experto en Maxar
- Necesito entender cómo funciona el API de Vantor
- Necesito entender cómo funciona el Vantor hub
- Necesito entender la diferencia entre el API de Vantor y el Vantor hub
- Necesito expertor en arquitectura y diseño de harness, arquitectura y diseño en ingeniería de software, experto en arquitectura y diseño de aplicaciones GIS y específicamente con Vantor/Maxar, experto en UX/UI
- Necesito crear un harness para Vantor
- Necesito crear una aplicación web GIS que aproveche las capacidades de Maxar. Esta app tiene que ser desarrollada por el harness
- Necesito elaborar los slides para la presentación, a mi me gusta https://revealjs.com/ pero puedes sugerir algo mejor
- Los slides deben estar en español de Colombia teniendo en cuenta que muchas palabras técnicas se usan en inglés
- El código debe estar en inglés
- La documentación puede estar en inglés
- Un nice-to-have es tener documentación del proyecto
- Todo debe ser desplegado con un servicio gratuito para que funcione en vivo, por ejemplo Vercel o github pages. El despliegue debe contener la aplicación GIS y los slides
- Necesito construir el harness con las capacidades necesarias para soportar todas las tareas
- Características del harness:
  - He usado SDD y me ha dado buen resultado, pero puedes sugerir algo mejor
  - Mecanismo de validación para confirmar que una tarea está completa. Recientemente he escuchado los términos "Cross-Provider Verified Development (CPVD)", "Cross-provider debate (CPD)" y "multi-model cross-checking" puedes analizar esos o proponer alguna otra estrategia
  - Medición de consumo de tokens
  - Estrategia para reducir el costo de tokens manteniendo la calidad del outcome
  - Recientemente he escuchado sobre el uso de OpenCode models para reducir el costo de tokens, puedes considerarlo pero no es obligatorio
  - Mecanismo de documentación
  - Mecanismo de despliegue
  - El harness debe ser auto-contenido, es decir, no debe depender de ningún servicio externo. La app GIS sí puede depender de servicios externos como Maxar, Vantor, etc.
  - El harness debe ser fácil de usar y entender
  - El harness debe ser escalable
  - El harness debe ser mantenible
  - El harness debe ser seguro
  - El harness debe ser portable
  - El harness debe ser open source
  - Considera arquitecturas probadas y comunes en la industria para el harness y los skills
- Por ahora el directorio raíz de este proyecto se llama talk-vantor pero puedes sugerir un nombre mejor si lo consideras necesario
- Todo el proyecto debe estar contenido en este directorio raíz y va a ser alojado en GitHub

 



