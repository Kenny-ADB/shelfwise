import { BOOKS } from './books.js';
import { assertAllowedKeys, getBookDetails, isPlainRecord, recommendBooks, searchBooks } from './catalog.js';

const TOOL_DEFINITIONS = Object.freeze([
  Object.freeze({
    name: 'search_books',
    description: 'Search the Shelfwise catalog by keywords, genre, mood, page count or minimum rating.',
    inputSchema: Object.freeze({
      type: 'object',
      properties: Object.freeze({
        query: Object.freeze({ type: 'string', maxLength: 100, description: 'Words from a title, author, genre, mood, tag or description.' }),
        genre: Object.freeze({ type: 'string', maxLength: 40, description: 'Genre such as Fantasy, Sci-Fi, Mystery, Nonfiction or Philosophy.' }),
        mood: Object.freeze({ type: 'string', maxLength: 40, description: 'Mood or tag such as calm, funny, hopeful, twisty or short.' }),
        maxPages: Object.freeze({ type: 'integer', minimum: 1, maximum: 2000, description: 'Maximum number of pages.' }),
        minRating: Object.freeze({ type: 'number', minimum: 0, maximum: 5, description: 'Minimum rating from 0 to 5.' }),
        limit: Object.freeze({ type: 'integer', minimum: 1, maximum: 10, description: 'Number of results to return, from 1 to 10.' }),
      }),
      additionalProperties: false,
    }),
  }),
  Object.freeze({
    name: 'recommend_books',
    description: 'Recommend up to five books from the Shelfwise catalog for a mood, genre or page limit.',
    inputSchema: Object.freeze({
      type: 'object',
      properties: Object.freeze({
        mood: Object.freeze({ type: 'string', maxLength: 40, description: 'The mood the reader wants, such as calm, funny, epic or hopeful.' }),
        genre: Object.freeze({ type: 'string', maxLength: 40, description: 'Preferred genre.' }),
        maxPages: Object.freeze({ type: 'integer', minimum: 1, maximum: 2000, description: 'Maximum number of pages.' }),
        limit: Object.freeze({ type: 'integer', minimum: 1, maximum: 5, description: 'Number of recommendations, from 1 to 5.' }),
      }),
      additionalProperties: false,
    }),
  }),
  Object.freeze({
    name: 'get_book_details',
    description: 'Get full details of one book by its id or exact title.',
    inputSchema: Object.freeze({
      type: 'object',
      properties: Object.freeze({
        id: Object.freeze({ type: 'string', maxLength: 120, description: 'Book id or exact title, such as piranesi or Piranesi.' }),
      }),
      required: Object.freeze(['id']),
      additionalProperties: false,
    }),
  }),
]);

const clone = (value) => JSON.parse(JSON.stringify(value));

const safeMessage = (error, fallback) => {
  if (error instanceof Error && [
    'Invalid arguments.',
    'Unknown tool.',
    'Book not found.',
  ].includes(error.message)) return error.message;
  return fallback;
};

export function createBookTools(books = BOOKS) {
  return {
    async listTools() {
      return clone(TOOL_DEFINITIONS);
    },

    async callTool(name, args) {
      if (typeof name !== 'string' || !TOOL_DEFINITIONS.some((tool) => tool.name === name)) {
        throw new Error('Unknown tool.');
      }
      if (!isPlainRecord(args)) throw new Error('Invalid arguments.');

      try {
        if (name === 'search_books') {
          const results = searchBooks(books, args);
          return JSON.stringify({ count: results.length, results });
        }
        if (name === 'recommend_books') {
          const results = recommendBooks(books, args);
          return JSON.stringify({ count: results.length, recommendations: results });
        }
        if (name === 'get_book_details') {
          assertAllowedKeys(args, ['id']);
          const book = getBookDetails(books, args.id);
          if (!book) throw new Error('Book not found.');
          return JSON.stringify(book);
        }
        throw new Error('Unknown tool.');
      } catch (error) {
        throw new Error(safeMessage(error, 'Tool unavailable.'));
      }
    },
  };
}
