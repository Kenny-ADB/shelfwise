import { BOOKS } from './books.js';

const MAX_QUERY_LENGTH = 100;
const MAX_LABEL_LENGTH = 40;
const MAX_ID_LENGTH = 120;

const invalidArguments = () => new Error('Invalid arguments.');

export const isPlainRecord = (value) => {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
};

export const assertAllowedKeys = (value, allowedKeys) => {
  if (!isPlainRecord(value)) throw invalidArguments();
  for (const key of Object.keys(value)) {
    if (!allowedKeys.includes(key)) throw invalidArguments();
  }
  return value;
};

const hasControlCharacter = (value) => /[\u0000-\u001f\u007f-\u009f]/.test(value);

const fold = (value) => String(value ?? '')
  .normalize('NFKC')
  .normalize('NFD')
  .replace(/\p{Diacritic}/gu, '')
  .toLowerCase()
  .trim();

const canonicalText = (value, { maxLength, required = false }) => {
  if (typeof value !== 'string') throw invalidArguments();
  if (value.length > maxLength) throw invalidArguments();
  if (hasControlCharacter(value)) throw invalidArguments();
  const canonical = value.normalize('NFKC').trim();
  if (required && canonical.length === 0) throw invalidArguments();
  return canonical;
};

const parseNumber = (value, { min, max, integer = false }) => {
  if (typeof value !== 'number' || !Number.isFinite(value)) throw invalidArguments();
  if (integer && !Number.isInteger(value)) throw invalidArguments();
  if (value < min || value > max) throw invalidArguments();
  return value;
};

const parseSearchOptions = (options) => {
  const input = assertAllowedKeys(options, ['query', 'genre', 'mood', 'maxPages', 'minRating', 'limit']);
  const parsed = {};

  if (Object.hasOwn(input, 'query')) parsed.query = canonicalText(input.query, { maxLength: MAX_QUERY_LENGTH });
  if (Object.hasOwn(input, 'genre')) parsed.genre = canonicalText(input.genre, { maxLength: MAX_LABEL_LENGTH });
  if (Object.hasOwn(input, 'mood')) parsed.mood = canonicalText(input.mood, { maxLength: MAX_LABEL_LENGTH });
  if (Object.hasOwn(input, 'maxPages')) parsed.maxPages = parseNumber(input.maxPages, { min: 1, max: 2000, integer: true });
  if (Object.hasOwn(input, 'minRating')) parsed.minRating = parseNumber(input.minRating, { min: 0, max: 5 });
  if (Object.hasOwn(input, 'limit')) parsed.limit = parseNumber(input.limit, { min: 1, max: 10, integer: true });

  return parsed;
};

const parseRecommendOptions = (options) => {
  const input = assertAllowedKeys(options, ['mood', 'genre', 'maxPages', 'limit']);
  const parsed = {};

  if (Object.hasOwn(input, 'mood')) parsed.mood = canonicalText(input.mood, { maxLength: MAX_LABEL_LENGTH });
  if (Object.hasOwn(input, 'genre')) parsed.genre = canonicalText(input.genre, { maxLength: MAX_LABEL_LENGTH });
  if (Object.hasOwn(input, 'maxPages')) parsed.maxPages = parseNumber(input.maxPages, { min: 1, max: 2000, integer: true });
  if (Object.hasOwn(input, 'limit')) parsed.limit = parseNumber(input.limit, { min: 1, max: 5, integer: true });

  return parsed;
};

const publicBook = ({ id, title, author, year, genres, mood, pages, rating, tags, blurb }) => ({
  id,
  title,
  author,
  year,
  genres: [...genres],
  mood: [...mood],
  pages,
  rating,
  tags: [...tags],
  blurb,
});

const displayBook = (book) => ({
  ...publicBook(book),
  colors: [...book.colors],
});

const searchableText = (book) => fold([
  book.title,
  book.author,
  book.year,
  book.genres.join(' '),
  book.mood.join(' '),
  book.tags.join(' '),
  book.blurb,
].join(' '));

const scoreBook = (book, terms, genre, mood) => {
  const title = fold(book.title);
  const author = fold(book.author);
  const genres = book.genres.map(fold);
  const moods = book.mood.map(fold);
  const tags = book.tags.map(fold);
  let score = book.rating;

  for (const term of terms) {
    if (title === term) score += 12;
    else if (title.startsWith(term)) score += 8;
    else if (title.includes(term)) score += 6;
    if (author.includes(term)) score += 5;
    if (genres.some((item) => item.includes(term))) score += 4;
    if (moods.some((item) => item.includes(term))) score += 4;
    if (tags.some((item) => item.includes(term))) score += 3;
    if (fold(book.blurb).includes(term)) score += 1;
  }

  if (genre) {
    if (genres.some((item) => item === genre)) score += 8;
    else if (genres.some((item) => item.includes(genre) || genre.includes(item))) score += 4;
  }

  if (mood) {
    if (moods.some((item) => item === mood)) score += 9;
    else if (moods.some((item) => item.includes(mood) || mood.includes(item))) score += 5;
    if (tags.some((item) => item.includes(mood) || mood.includes(item))) score += 3;
  }

  return score;
};

const matchesBook = (book, { terms, genre, mood, maxPages, minRating }) => {
  if (maxPages !== undefined && book.pages > maxPages) return false;
  if (minRating !== undefined && book.rating < minRating) return false;
  if (genre && !book.genres.some((item) => {
    const value = fold(item);
    return value === genre || value.includes(genre) || genre.includes(value);
  })) return false;
  if (mood) {
    const candidates = [...book.mood, ...book.tags].map(fold);
    if (!candidates.some((item) => item === mood || item.includes(mood) || mood.includes(item))) return false;
  }
  if (terms.length > 0) {
    const haystack = searchableText(book);
    if (!terms.every((term) => haystack.includes(term))) return false;
  }
  return true;
};

export function filterCatalog(books = BOOKS, options) {
  const input = assertAllowedKeys(options, ['query', 'genre']);
  const query = Object.hasOwn(input, 'query') ? canonicalText(input.query, { maxLength: MAX_QUERY_LENGTH }) : '';
  const genreText = Object.hasOwn(input, 'genre') ? canonicalText(input.genre, { maxLength: MAX_LABEL_LENGTH }) : '';
  const terms = fold(query).split(/\s+/).filter(Boolean);
  const genre = genreText && fold(genreText) !== 'all' ? fold(genreText) : '';
  const availableGenres = new Set(books.flatMap((book) => book.genres.map(fold)));

  if (genre && !availableGenres.has(genre)) throw invalidArguments();

  return books
    .filter((book) => matchesBook(book, { terms, genre, mood: '', maxPages: undefined, minRating: undefined }))
    .map(displayBook);
}

export function searchBooks(books = BOOKS, options) {
  const input = parseSearchOptions(options);
  const terms = fold(input.query ?? '').split(/\s+/).filter(Boolean);
  const genre = input.genre ? fold(input.genre) : '';
  const mood = input.mood ? fold(input.mood) : '';
  const limit = input.limit ?? 5;

  return books
    .filter((book) => matchesBook(book, {
      terms,
      genre,
      mood,
      maxPages: input.maxPages,
      minRating: input.minRating,
    }))
    .map((book) => ({ book, score: scoreBook(book, terms, genre, mood) }))
    .sort((left, right) => right.score - left.score || right.book.rating - left.book.rating)
    .slice(0, limit)
    .map(({ book }) => publicBook(book));
}

export function recommendBooks(books = BOOKS, options) {
  const input = parseRecommendOptions(options);
  const limit = input.limit ?? 3;
  const matches = searchBooks(books, {
    ...(Object.hasOwn(input, 'mood') ? { mood: input.mood } : {}),
    ...(Object.hasOwn(input, 'genre') ? { genre: input.genre } : {}),
    ...(Object.hasOwn(input, 'maxPages') ? { maxPages: input.maxPages } : {}),
    limit,
  });

  return matches.map((book) => ({
    id: book.id,
    title: book.title,
    author: book.author,
    genres: [...book.genres],
    pages: book.pages,
    rating: book.rating,
    reason: input.mood
      ? `Matches the "${input.mood}" mood with a ${book.rating} rating.`
      : input.genre
        ? `A strong ${input.genre} pick rated ${book.rating}.`
        : `Highly rated at ${book.rating} with a ${book.pages}-page read.`,
    blurb: book.blurb,
  }));
}

export function getBookDetails(books = BOOKS, id) {
  const target = fold(canonicalText(id, { maxLength: MAX_ID_LENGTH, required: true }));
  const book = books.find((item) => fold(item.id) === target || fold(item.title) === target);
  if (!book) return null;
  return {
    ...publicBook(book),
    summary: `${book.title} by ${book.author} (${book.year}) is a ${book.pages}-page ${book.genres.join(' / ')} book rated ${book.rating}. ${book.blurb}`,
  };
}
