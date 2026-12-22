import { attachAiConnect } from './slices/ai-connect/ai-connect.js';
import { mountCatalogUi } from './slices/catalog-ui/ui.js';
import { BOOKS } from './slices/catalog/books.js';
import { createBookTools } from './slices/catalog/tools.js';

const tools = createBookTools(BOOKS);
mountCatalogUi(document);
attachAiConnect({
  document,
  config: window.SHELFWISE_CONFIG,
  tools,
});
