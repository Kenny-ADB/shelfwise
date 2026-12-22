# Default Deny · evidencia de cumplimiento

**Política aplicada:** Default Deny v1.0 (universal). **Fecha de recertificación:** 2026-12-22.

## Alcance real

Shelfwise es un sitio estático sin autenticación, sin base de datos, sin API propia y sin datos de usuario. Los puntos de entrada son:

1. `index.html` y los módulos estáticos servidos al navegador.
2. Las tools del catálogo (`search_books`, `recommend_books`, `get_book_details`) que invoca el modelo desde AI Connect.
3. El servidor HTTP local de desarrollo Node (`slices/static-host/server.js`).
4. El flujo de publicación GitHub Pages, que sube únicamente `dist/`.

## Allowlist derivable

| Superficie | Fuente de verdad | Operación permitida |
| --- | --- | --- |
| Archivos publicados | `slices/static-host/public-files.js` (`PUBLIC_FILES`) | `npm run build` copia solo esa lista a `dist/`; cualquier ruta fuera de la lista se rechaza. |
| Rutas y métodos HTTP locales | `slices/static-host/server.js` | Solo `GET` y `HEAD`; solo rutas canónicas de `PUBLIC_FILES`; sin query, sin dot-segments, sin backslashes, sin cuerpos. |
| Tools de IA | `slices/catalog/tools.js` (`TOOL_DEFINITIONS`) | Solo `search_books`, `recommend_books` y `get_book_details`. |
| Argumentos de tools | `slices/catalog/catalog.js` | Campos, tipos, longitudes y rangos declarados por tool; `additionalProperties: false`; se rechaza cualquier campo desconocido o ambiguo. |
| Egress del navegador | `slices/ai-connect/ai-connect.js` y CSP en `index.html` | Script externo único `https://cdn.jsdelivr.net/npm/@tensorpass/aiconnect-elements@0.1/dist/aiconnect-elements.js`; conexiones declaradas a TensorPass y OpenRouter. |
| Flujo de despliegue | `.github/workflows/pages.yml` | `npm test`, `slices:check --strict`, `npm run build` y subida exclusiva de `dist/`. |

## Controles aplicados

- **Cierre:** los archivos no listados no se copian a `dist/` y el servidor no los sirve aunque existan en el repo.
- **Cierre de interpretación:** los argumentos de tools y la configuración del site key se validan en tiempo de ejecución; se rechaza lo desconocido y lo mal formado.
- **Canonicalización:** se normaliza texto con NFKC/NFD, se rechazan caracteres de control y se rechazan rutas ambiguas (`..`, `.`, `//`, `\`, query).
- **Fallo cerrado:** configuración inválida, script no cargado, archivo ausente, error de lectura o excepción producen denegación o respuesta genérica; nunca habilitan una ruta alternativa.
- **Presupuesto:** URL local ≤ 512 bytes, archivos estáticos ≤ 2 MB, archivos públicos ≤ 2 MB, query de búsqueda ≤ 100 caracteres, etiquetas ≤ 40, id ≤ 120, resultados ≤ 10, recomendaciones ≤ 5; timeouts y `maxHeaderSize` fijados en el servidor local.
- **Salida:** DTOs explícitos en las tools; render DOM con `textContent` y `createElement`, sin `innerHTML`; tipos MIME fijos con `nosniff`; cabeceras de seguridad fijas y CSP en servidor local y `meta` CSP en `index.html`.
- **Red:** solo se carga el script externo de la URL fija de jsDelivr; no hay redirects ni URLs construidas con entrada del usuario.
- **Instrucción:** las tools tienen allowlist y validación de argumentos; el modelo no puede invocar herramientas no declaradas.
- **Idempotencia:** `attachAiConnect` no vuelve a montar el script si ya hubo un intento; `GET`/`HEAD` son idempotentes.

## Denegaciones probadas

Las pruebas viven dentro de cada slice y se ejecutan con `npm test`:

- `slices/catalog/catalog.test.js`: campos desconocidos, `__proto__`, tipos inválidos, longitudes y rangos fuera de límite, tool desconocida, argumentos ausentes y errores sin eco de entrada.
- `slices/catalog-ui/view-model.test.js`: sort, género y query fuera de allowlist; estado inválido.
- `slices/ai-connect/ai-connect.test.js`: configuración ausente, site key inválido, tools inválidas, doble montaje y fallo de carga del script.
- `slices/static-host/static-host.test.js`: métodos no permitidos, archivos no públicos, traversal, dot-segments, backslashes, doble slash, query, encoding inválido, URL sobresaliente, cuerpo en GET y allowlist exacta de `dist/`.

## Excepciones

No hay excepciones vigentes. Registro vacío.

## Evidencia y verificación

| Requisito | Evidencia |
| --- | --- |
| Allowlist derivable | `slices/static-host/public-files.js`, `slices/catalog/tools.js` y `npm run build` |
| Prueba de denegación por entrada | `npm test` |
| Operación no enumerada | pruebas de tools, UI, configuración AI Connect y servidor |
| Bypass por camino alternativo | pruebas de servidor para archivos del repo fuera de `dist/` y traversal |
| Fallo cerrado | pruebas de configuración inválida, script fallido, tool desconocida y error de lectura |
| Aislamiento entre tenants | No aplica: no hay tenants, sesiones ni datos persistentes |
| Revisión por segunda persona | Pendiente de revisión humana independiente; no verificada automáticamente |
| CI | `.github/workflows/ci.yml` y `.github/workflows/pages.yml` ejecutan pruebas, `slices:check --strict` y build |
| Recertificación | 2026-12-22 |

## Límites

La política no cubre la seguridad del proveedor de IA, de AI Wallet, de OpenRouter ni de TensorPass. GitHub Pages no permite cabeceras HTTP personalizadas, por lo que la CSP de producción va en `index.html` como `meta`; el servidor local sí envía cabeceras completas. La revisión por segunda persona del último cambio de política no puede automatizarse y queda pendiente.
