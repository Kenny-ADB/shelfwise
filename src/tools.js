import { BOOKS } from './books.js';

const normalize = (value) => String(value ?? '')
  .normalize('NFD')
  .replace(/\p{Diacritic}/gu, '')
  .toLowerCase()
  .trim();

const limitOf = (value, fallback = 5, max = 10) => {
  const number = Number(value);
  if (!Number.isFinite(number) || number < 1) return fallback;
  return Math.min(Math.floor(number), max);
};

const publicBook = ({ id, title, author, year, genres, mood, pages, rating, tags, blurb }) => ({
  id,
  title,
  author,
  year,
  genres,
  mood,
  pages,
  rating,
  tags,
  blurb,
});

const searchableText = (book) => normalize([
  book.title,
  book.author,
  book.year,
  book.genres.join(' '),
  book.mood.join(' '),
  book.tags.join(' '),
  book.blurb,
].join(' '));

const scoreBook = (book, terms, genre, mood) => {
  const title = normalize(book.title);
  const author = normalize(book.author);
  const genres = book.genres.map(normalize);
  const moods = book.mood.map(normalize);
  const tags = book.tags.map(normalize);
  let score = book.rating;

  for (const term of terms) {
    if (title === term) score += 12;
    else if (title.startsWith(term)) score += 8;
    else if (title.includes(term)) score += 6;
    if (author.includes(term)) score += 5;
    if (genres.some((item) => item.includes(term))) score += 4;
    if (moods.some((item) => item.includes(term))) score += 4;
    if (tags.some((item) => item.includes(term))) score += 3;
    if (normalize(book.blurb).includes(term)) score += 1;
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

export function searchBooks(books = BOOKS, options = {}) {
  const terms = normalize(options.query).split(/\s+/).filter(Boolean);
  const genre = normalize(options.genre);
  const mood = normalize(options.mood);
  const maxPages = Number(options.maxPages);
  const minRating = Number(options.minRating);
  const limit = limitOf(options.limit);

  return books
    .filter((book) => {
      if (Number.isFinite(maxPages) && maxPages > 0 && book.pages > maxPages) return false;
      if (Number.isFinite(minRating) && minRating > 0 && book.rating < minRating) return false;
      if (genre && !book.genres.some((item) => {
        const value = normalize(item);
        return value === genre || value.includes(genre) || genre.includes(value);
      })) return false;
      if (mood) {
        const candidates = [...book.mood, ...book.tags].map(normalize);
        if (!candidates.some((item) => item === mood || item.includes(mood) || mood.includes(item))) return false;
      }
      if (terms.length > 0) {
        const haystack = searchableText(book);
        if (!terms.every((term) => haystack.includes(term))) return false;
      }
      return true;
    })
    .map((book) => ({ book, score: scoreBook(book, terms, genre, mood) }))
    .sort((left, right) => right.score - left.score || right.book.rating - left.book.rating)
    .slice(0, limit)
    .map(({ book }) => publicBook(book));
}

export function recommendBooks(books = BOOKS, options = {}) {
  const mood = normalize(options.mood);
  const genre = normalize(options.genre);
  const limit = limitOf(options.limit, 3, 5);
  const matches = searchBooks(books, {
    mood: options.mood,
    genre: options.genre,
    maxPages: options.maxPages,
    limit,
  });

  return matches.map((book) => ({
    id: book.id,
    title: book.title,
    author: book.author,
    genres: book.genres,
    pages: book.pages,
    rating: book.rating,
    reason: mood
      ? `Matches the "${options.mood}" mood with a ${book.rating} rating.`
      : genre
        ? `A strong ${options.genre} pick rated ${book.rating}.`
        : `Highly rated at ${book.rating} with a ${book.pages}-page read.`,
    blurb: book.blurb,
  }));
}

export function getBookDetails(books = BOOKS, id) {
  const target = normalize(id);
  const book = books.find((item) => normalize(item.id) === target || normalize(item.title) === target);
  if (!book) return null;
  return {
    ...publicBook(book),
    summary: `${book.title} by ${book.author} (${book.year}) is a ${book.pages}-page ${book.genres.join(' / ')} book rated ${book.rating}. ${book.blurb}`,
  };
}

export function createBookTools(books = BOOKS) {
  return {
    async listTools() {
      return [
        {
          name: 'search_books',
          description: 'Search the Shelfwise catalog by keywords, genre, mood, page count or minimum rating.',
          inputSchema: {
            type: 'object',
            properties: {
              query: { type: 'string', description: 'Words from a title, author, genre, mood, tag or description.' },
              genre: { type: 'string', description: 'Genre such as Fantasy, Sci-Fi, Mystery, Nonfiction or Philosophy.' },
              mood: { type: 'string', description: 'Mood or tag such as calm, funny, hopeful, twisty or short.' },
              maxPages: { type: 'number', description: 'Maximum number of pages.' },
              minRating: { type: 'number', description: 'Minimum rating from 0 to 5.' },
              limit: { type: 'number', description: 'Number of results to return, from 1 to 10.' },
            },
            additionalProperties: false,
          },
        },
        {
          name: 'recommend_books',
          description: 'Recommend up to five books from the Shelfwise catalog for a mood, genre or page limit.',
          inputSchema: {
            type: 'object',
            properties: {
              mood: { type: 'string', description: 'The mood the reader wants, such as calm, funny, epic or hopeful.' },
              genre: { type: 'string', description: 'Preferred genre.' },
              maxPages: { type: 'number', description: 'Maximum number of pages.' },
              limit: { type: 'number', description: 'Number of recommendations, from 1 to 5.' },
            },
            additionalProperties: false,
          },
        },
        {
          name: 'get_book_details',
          description: 'Get full details of one book by its id or exact title.',
          inputSchema: {
            type: 'object',
            properties: {
              id: { type: 'string', description: 'Book id or exact title, such as piranesi or Piranesi.' },
            },
            required: ['id'],
            additionalProperties: false,
          },
        },
      ];
    },

    async callTool(name, args = {}) {
      if (name === 'search_books') {
        const results = searchBooks(books, args);
        return JSON.stringify({ count: results.length, results });
      }
      if (name === 'recommend_books') {
        const results = recommendBooks(books, args);
        return JSON.stringify({ count: results.length, recommendations: results });
      }
      if (name === 'get_book_details') {
        const book = getBookDetails(books, args.id);
        if (!book) throw new Error(`No book found with id or title "${args.id}".`);
        return JSON.stringify(book);
      }
      throw new Error(`Unknown tool ${name}`);
    },
  };
}
