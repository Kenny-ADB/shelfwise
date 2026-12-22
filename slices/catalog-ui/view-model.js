import { BOOKS, GENRES } from '../catalog/books.js';
import { filterCatalog } from '../catalog/catalog.js';

export const SORT_OPTIONS = Object.freeze(['featured', 'title', 'pages', 'newest']);
export const GENRE_FILTERS = Object.freeze(['All', ...GENRES]);
export const CATALOG_SIZE = BOOKS.length;

const MAX_QUERY_LENGTH = 100;
const hasControlCharacter = (value) => /[\u0000-\u001f\u007f-\u009f]/.test(value);

export const parseQueryInput = (value) => {
  if (typeof value !== 'string') return null;
  if (value.length > MAX_QUERY_LENGTH) return null;
  if (hasControlCharacter(value)) return null;
  return value.normalize('NFKC').trim();
};

export const parseSortInput = (value) => (
  typeof value === 'string' && SORT_OPTIONS.includes(value) ? value : null
);

export const parseGenreInput = (value) => (
  typeof value === 'string' && GENRE_FILTERS.includes(value) ? value : null
);

export const createCatalogState = () => ({
  query: '',
  genre: 'All',
  sort: 'featured',
});

export function selectBooks(state) {
  if (!state || typeof state !== 'object') throw new Error('Invalid catalog state.');
  const query = parseQueryInput(state.query);
  const genre = parseGenreInput(state.genre);
  const sort = parseSortInput(state.sort);

  if (query === null || genre === null || sort === null) throw new Error('Invalid catalog state.');

  const books = filterCatalog(BOOKS, { query, genre });

  if (sort === 'title') return books.sort((left, right) => left.title.localeCompare(right.title));
  if (sort === 'pages') return books.sort((left, right) => left.pages - right.pages);
  if (sort === 'newest') return books.sort((left, right) => right.year - left.year);
  return books.sort((left, right) => right.rating - left.rating);
}
