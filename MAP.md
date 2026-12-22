# MAPA DE SLICES

**Leyenda:** cada slice ocupa una línea con el formato `ruta # responsabilidad | entrada | efectos | deps: ...`; `none` indica que el campo no aplica y `deps: none` que no depende de otro slice.

**Contexto:** Node 20+ y navegador moderno; sitio estático publicado en GitHub Pages y servido en local por Node. Entry points: `index.html`, `main.js`, `slices/static-host/server.js`; composición raíz en `main.js`.

## MAPA DE SLICES

### Navegador

slices/catalog # catálogo de libros, búsqueda, recomendaciones, detalles y tools IA con validación estricta de entrada | searchBooks, recommendBooks, getBookDetails, filterCatalog, createBookTools | none | deps: none
slices/catalog-ui # interfaz del catálogo, filtros, orden, modal y renderizado DOM seguro sin innerHTML | mountCatalogUi | DOM del navegador | deps: slices/catalog
slices/ai-connect # carga controlada de AI Connect desde URL fija con site key validado, tools allowlisted y botón Chat propio | attachAiConnect, selectSiteKey | DOM y script externo https://cdn.jsdelivr.net | deps: none
slices/scroll-reveal # animaciones de aparición por scroll una sola vez por carga, estáticas después y con reduced-motion | initScrollReveal | DOM del navegador | deps: none

### Node

slices/static-host # allowlist de archivos públicos, build a dist y servidor HTTP local fail-closed | buildPublic, createStaticServer, parsePort | sistema de archivos y HTTP local | deps: slices/catalog, slices/catalog-ui, slices/ai-connect, slices/scroll-reveal
