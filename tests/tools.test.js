import test from 'node:test';
import assert from 'node:assert/strict';
import { BOOKS } from '../src/books.js';
import { createBookTools, getBookDetails, recommendBooks, searchBooks } from '../src/tools.js';

test('searchBooks finds a book by title and author', () => {
  const byTitle = searchBooks(BOOKS, { query: 'piranesi' });
  assert.equal(byTitle[0]?.id, 'piranesi');

  const byAuthor = searchBooks(BOOKS, { query: 'susanna clarke' });
  assert.equal(byAuthor[0]?.id, 'piranesi');
});

test('searchBooks filters by genre, page limit and rating', () => {
  const fantasy = searchBooks(BOOKS, { genre: 'Fantasy', limit: 10 });
  assert.ok(fantasy.length > 0);
  assert.ok(fantasy.every((book) => book.genres.includes('Fantasy')));

  const shortBooks = searchBooks(BOOKS, { maxPages: 250, limit: 10 });
  assert.ok(shortBooks.length > 0);
  assert.ok(shortBooks.every((book) => book.pages <= 250));

  const best = searchBooks(BOOKS, { minRating: 4.6, limit: 10 });
  assert.ok(best.length > 0);
  assert.ok(best.every((book) => book.rating >= 4.6));
});

test('searchBooks returns an empty list when nothing matches', () => {
  assert.deepEqual(searchBooks(BOOKS, { query: 'quantum underwater basket weaving' }), []);
});

test('recommendBooks explains each recommendation', () => {
  const recommendations = recommendBooks(BOOKS, { mood: 'calm', limit: 3 });
  assert.ok(recommendations.length > 0);
  assert.ok(recommendations.length <= 3);
  assert.equal(recommendations[0].id, 'piranesi');
  assert.match(recommendations[0].reason, /calm/i);
});

test('getBookDetails accepts an id or an exact title', () => {
  assert.equal(getBookDetails(BOOKS, 'piranesi')?.title, 'Piranesi');
  assert.equal(getBookDetails(BOOKS, 'Piranesi')?.id, 'piranesi');
  assert.equal(getBookDetails(BOOKS, 'does-not-exist'), null);
});

test('book tools expose schemas and run tool calls', async () => {
  const tools = createBookTools(BOOKS);
  const definitions = await tools.listTools();
  assert.deepEqual(definitions.map((tool) => tool.name), ['search_books', 'recommend_books', 'get_book_details']);

  const searchResult = JSON.parse(await tools.callTool('search_books', { mood: 'hopeful', limit: 2 }));
  assert.ok(searchResult.count > 0);
  assert.ok(searchResult.results.length <= 2);

  const details = JSON.parse(await tools.callTool('get_book_details', { id: 'dune' }));
  assert.equal(details.author, 'Frank Herbert');

  await assert.rejects(() => tools.callTool('unknown_tool', {}), /Unknown tool/);
  await assert.rejects(() => tools.callTool('get_book_details', { id: 'nope' }), /No book found/);
});
