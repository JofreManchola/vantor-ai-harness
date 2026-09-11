# Guion — 50 minutos

**Título oficial:** *¿Y si la IA pudiera ver la tierra, más allá del Prompt?
Arquitectura de un AI Harness Robusto usando Vantor Hub*

- Charla: 11-sep-2026, 18:00, virtual. Bloque de 1 h; **50 min de contenido**,
  sin Q&A garantizado.
- Audiencia: equipos clasificados al Codefest (estudiantes + alféreces/cadetes
  EMAVI), gente de academia, industria y FAC.
- Idioma: español de Colombia. Términos técnicos en inglés donde es natural
  (*harness, hook, skill, tool call, tile, footprint, basemap*).
- Regla de oro del demo: **si algo falla en vivo, se dice y se muestra el
  respaldo**. Eso *es* la charla: un harness robusto asume que las cosas fallan.

> Nota de desarrollo: este guion es la especificación del producto. Los slides
> y el demo se construyen contra él. Aprobado por: Jofre Manchola, 2026-09-11.

---

## Bloque 0 — Gancho (4 min)

**Objetivo:** que entiendan en 60 segundos por qué "un prompt" no alcanza.

**Qué mostrar:** slide de título → una sola imagen satelital de Colombia
(Vivid 30 cm, Cartagena) ocupando toda la pantalla → teaser del demo
(15–30 s: escribir una frase en español, aparecer footprints sobre el mapa).

**Qué decir (borrador):**

> "Le pedí a un modelo de lenguaje que me mostrara la tierra. Me respondió
> con mucha elocuencia… y cero píxeles. El prompt no ve nada. Para que una IA
> *vea* el territorio hace falta una cadena completa: descubrir qué imágenes
> existen, seleccionar la correcta, procesarla e interpretarla. Hoy les voy a
> mostrar cómo se construye esa cadena con Vantor Hub — y más importante:
> cómo se construye *con un agente*, de forma verificable."

> "Y como esto es el Codefest: todo lo que van a ver lo construí con el mismo
> tipo de harness que ustedes pueden montar antes del 18 de septiembre."

**Respaldo:** si el teaser en vivo falla, captura/GIF embebido en el slide.

---

## Bloque 1 — Vantor, Maxar y qué se está usando (5 min)

**Objetivo:** desambiguar la marca y el producto. La audiencia *va* a encontrar
documentación que dice "Maxar" por todas partes; hay que darles el mapa mental.

**Qué mostrar:** diagrama simple de tres cajas:
`Vantor (la empresa)` → `Vantor Hub (el producto, hub.vantor.com)` →
`Hub APIs (api.maxar.com — la puerta programática)`.

**Qué decir (borrador):**

> "Primero la obviedad que confunde a todo el mundo: Vantor **es** Maxar
> Intelligence con otro nombre — el rebrand es de octubre de 2025. La parte de
> satélites, Maxar Space Systems, quedó como otra empresa: Lanteris. Por eso la
> documentación mezcla los dos nombres, y por eso — detalle delicioso — la API
> vive en `api.maxar.com` y la key se pasa como `maxar_api_key`."

> "Segundo: Vantor Hub y 'la API de Vantor' no son dos productos. Hub es la
> plataforma; las Hub APIs son su puerta programática: Discovery, Streaming
> Basemaps, Raster Analytics, Vector Analytics, Ordering, Tasking… hoy usamos
> tres: Discovery, Basemaps y Raster Analytics."

> "¿Por qué Vantor y no cualquier proveedor? 30 cm de resolución nativa, HD a
> ~15 cm, 4–5 m de exactitud CE90, más de 125 petabytes de archivo de 20 años,
> procesamiento *on demand* sin descargar nada, y — el que más me gusta para
> esta charla — Change Monitoring con radar, que ve de noche y entre nubes."

**Respaldo:** ninguno necesario (contenido verbal + diagrama estático).

---

## Bloque 2 — La cadena: descubrir → seleccionar → procesar → interpretar (6 min)

**Objetivo:** la columna narrativa. Que salgan sabiendo *por qué* el discovery
importa.

**Qué mostrar:** diagrama de la cadena con los números reales:
`125 PB de archivo` → Discovery → `3 candidatos` → IPE → `1 PNG` → agente.

**Qué decir (borrador):**

> "Aquí está el problema que nadie le cuenta a un agente: el archivo de Vantor
> tiene más de 125 petabytes. Un agente 'desnudo' — un prompt con buenas
> intenciones — no puede mirarlo todo. Descubrir no es 'buscar fotos': es
> **reducir 125 PB a tres candidatos baratos** sobre los que el agente sí
> puede razonar."

> "Y en GIS el agente desnudo falla de formas muy concretas: no sabe qué
> colecciones existen, no sabe que la nubosidad del strip no es la nubosidad
> de tu área de interés — Vantor te calcula ambas —, y no puede decodificar un
> GeoTIFF de 40 mil píxeles en el navegador. Cada uno de esos vacíos es una
> *tool* que hay que darle."

> "La cadena queda así: **descubrir** (Discovery STAC), **seleccionar** (el
> agente rankea por nubosidad *del AOI*, fecha y off-nadir), **procesar**
> (Raster Analytics, el Image Processing Engine), **interpretar** (el modelo
> razona sobre el resultado). Cuatro eslabones, cuatro tools."

**Respaldo:** el diagrama solo ya cuenta el bloque.

---

## Bloque 3 — Anatomía del AI harness (11 min)

**Objetivo:** el corazón técnico de la charla. Mostrar el `.devin/` real del
repo — no un dibujo idealizado.

**Qué mostrar:** el repo abierto en el editor, navegando `AGENTS.md`,
`.devin/agents/`, `.devin/skills/`, `.devin/hooks.v1.json`, `specs/` y
`scripts/`. Cada pieza con su "por qué".

**Qué decir (borrador):**

> "Un harness no es un framework que instalas: es **la estructura que le das al
> agente para que trabaje como un equipo y no como una improvisación**.
> Cuatro piezas: agentes, skills, tools y hooks."

> "**Agentes.** Cada rol del proyecto es un subagente con modelo fijado: el
> arquitecto GIS y el que escribe specs corren en un modelo fuerte; el
> implementador en uno rápido; y el verificador — atención — corre en *otro
> proveedor*. Eso lo vemos en el siguiente bloque."

> "**Skills.** Procedimientos empaquetados en markdown: `/spec`, `/implement`,
> `/verify`, `/document`, `/ship`. Un skill es 'cómo hacemos X aquí', escrito
> una vez y reutilizable. Es spec-driven development: primero la spec con
> criterios de aceptación, después el código."

> "**Tools.** Lo que el agente puede *hacer*: buscar en Discovery, pedir un
> tile, validar endpoints. Este script `validate-vantor.mjs` es una tool: la
> validación es un comando, no una corazonada."

> "**Hooks.** Guardarraíles que se ejecutan solos: uno bloquea que un secreto
> llegue al repo, otro registra cada tool call en un JSONL — telemetría real —,
> y un stop-gate impide que el agente declare victoria sin correr `/verify`."

**Respaldo:** capturas del árbol `.devin/` en los slides por si no hay editor
en pantalla.

---

## Bloque 4 — Verificación: un modelo no puede ser su propio juez (8 min)

**Objetivo:** la idea más exportable de la charla. Cross-provider verification
+ telemetría.

**Qué mostrar:** un `verification.md` real generado por el harness: spec →
diff → veredicto PASS/FAIL con razones, firmado por un modelo de otro
proveedor. Después el JSONL de telemetría.

**Qué decir (borrador):**

> "El error más común con agentes: pedirle al mismo modelo que escribió el
> código que lo revise. Es el equivalente a calificar tu propio examen. Aquí el
> implementador trabaja en un proveedor y el verificador en otro — el diff se
> revisa contra la spec, no contra la opinión del autor, y el veredicto queda
> escrito en el repo."

> "¿Y el costo? Estrategia deliberada: modelo fuerte solo donde paga —
> arquitectura y verificación —; modelo rápido para implementar. La telemetría
> por hooks nos dice cuántas tool calls tomó cada tarea y cuántas pasaron a la
> primera. (Transparencia: el conteo crudo de tokens no lo expone esta
> herramienta; queda documentado en el roadmap en vez de fingirlo.)"

**Respaldo:** `verification.md` está commiteado — el slide lleva el enlace a
GitHub. El JSONL de telemetría es **local**: registra texto de prompts y por eso
`.devin/telemetry/` está fuera del repo a propósito. Si se muestra en vivo,
decir exactamente eso.

---

## Bloque 5 — Demo: Mirador (9 min)

**Objetivo:** la cadena completa, en vivo, sobre Colombia.

**Qué mostrar (guión del demo):**

1. Mirador abre con **Vivid Mosaic 30 cm** sobre Colombia. Zoom a Cartagena:
> "Esto no es un mapa pintado: son 30 centímetros por píxel, streameado como
> tiles WMTS."
2. Consulta en español: *"imágenes recientes de Cartagena con pocas nubes"*.
   El LLM la traduce a parámetros estructurados (bbox, fechas, cloud cover)
   → Discovery STAC → footprints dibujados sobre el mapa con fecha, sensor,
   nubosidad **del AOI**, off-nadir.
3. Seleccionar un candidato → **preview** `browse` (RGB 8-bit con corrección
   atmosférica), decodificado en el servidor a PNG.
4. La firma de la charla — **composición IPE dirigida por intención**:
   *"hay neblina, límpiala"* → `acomp=true`; *"quiero ver vegetación"* →
   `bands=nir1,red,green` (falso color). El agente produce la receta IPE, el
   servidor la ejecuta, el PNG aparece como overlay.
5. Si el tiempo da: capa **Change Monitoring SAR** como overlay WMS —
> "radar: ve de noche y entre nubes".

> "Miren lo que acaba de pasar: lenguaje natural → query estructurado →
> 125 PB reducidos a tres candidatos → procesamiento on demand → resultado
> verificable. La key nunca salió del servidor; si Vantor cae, las fixtures
> grabadas cuentan la misma historia."

**Respaldos (en orden):** modo fixture dentro de la app → GIF embebido en el
slide → capturas estáticas. Se nombra en voz alta qué respaldo se está usando:
eso demuestra el harness, no lo esconde.

---

## Bloque 6 — Cómo aplicarlo al reto (4 min)

**Objetivo:** checklist accionable para el 18–19 de septiembre.

**Qué mostrar:** checklist en pantalla (máx. 6 ítems):

1. Spec antes que prompt: problema, criterios de aceptación, comando de
   verificación.
2. El agente no ve nada sin tools: diseñen la cadena *descubrir → seleccionar
   → procesar → interpretar* para su dominio.
3. Verificador en otro proveedor, o al menos otro modelo.
4. Hooks para lo que no debe pasar jamás: secretos, comandos destructivos.
5. Fixtures desde el día 1: que el demo no dependa de la red del auditorio.
6. Telemetría mínima: si no miden, no pueden defender el diseño ante el jurado.

**Qué decir (borrador):**

> "El reto se publica al inicio de la jornada y tienen 24 horas. El equipo que
> llegue con un harness — aunque sea mínimo: un AGENTS.md, dos skills, un hook
> de secretos y un script de verificación — no programa más rápido: *falla más
> barato*. En 24 horas eso es la diferencia entre un demo y una disculpa."

---

## Bloque 7 — Alternativa libre (2 min)

**Objetivo:** nadie salga pensando "esto requiere Devin".

**Qué mostrar:** slide con OpenCode + OpenChamber.

**Qué decir (borrador):**

> "¿No tienen Devin, Cursor ni Claude Code? El mismo harness corre sobre
> **OpenCode** — agente open-source que habla con decenas de proveedores,
> incluidos modelos locales — y **OpenChamber**, la UI open-source para
> supervisarlo. Todo lo que vieron es markdown plano: `AGENTS.md`, skills,
> scripts. La arquitectura es portable porque las instrucciones son texto, no
> features de un vendor."

---

## Bloque 8 — Cierre (1 min)

**Qué decir (borrador):**

> "El prompt no ve nada. Pero un agente con las tools correctas, una spec
> clara y un juez independiente sí puede descubrir, seleccionar, procesar e
> interpretar la tierra — a 30 centímetros por píxel, sobre Colombia, en
> tiempo real. Eso es un harness. Gracias."

**Qué mostrar:** slide final con la cadena + título de la charla.
Sin URL ni QR del repo (no se promete compartirlo).

---

## Marcas y restricciones

- Logos: Vantor + DreamGIS en el slide de título **solo si** se confirma el
  branding vigente (DreamGIS aún publica logos "Maxar") y el permiso de uso.
- No prometer NDVI/NDWI: no hay IPEScript público documentado. El falso color
  sí (`bands=nir1,red,green`).
- No prometer el repositorio. No incluir URL/QR salvo decisión posterior.
- Si se menciona el Change Monitoring SAR, decir la verdad: la cobertura de
  detecciones no es uniforme; el AOI se elige de los datos en vivo.
