import { attachAiConnect } from './slices/ai-connect/ai-connect.js';
import { mountCatalogUi } from './slices/catalog-ui/ui.js';
import { BOOKS } from './slices/catalog/books.js';
import { createBookTools } from './slices/catalog/tools.js';
import { initScrollReveal } from './slices/scroll-reveal/scroll-reveal.js';

const tools = createBookTools(BOOKS);
mountCatalogUi(document);
initScrollReveal({ document, window });
attachAiConnect({
  document,
  config: window.SHELFWISE_CONFIG,
  tools,
});
