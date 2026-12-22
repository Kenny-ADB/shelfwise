import test from 'node:test';
import assert from 'node:assert/strict';
import { BOOKS } from './books.js';
import { filterCatalog, getBookDetails, recommendBooks, searchBooks } from './catalog.js';
import { createBookTools } from './tools.js';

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

test('searchBooks rejects undeclared fields, bad types and out-of-budget input', () => {
  const invalidCases = [
    undefined,
    null,
    [],
    { extra: true },
    { query: 42 },
    { query: 'a'.repeat(101) },
    { query: 'bad\u0000query' },
    { genre: 5 },
    { mood: 'x'.repeat(41) },
    { maxPages: 0 },
    { maxPages: 2001 },
    { maxPages: 10.5 },
    { maxPages: '100' },
    { minRating: -1 },
    { minRating: 5.1 },
    { minRating: Number.NaN },
    { limit: 0 },
    { limit: 11 },
    { limit: 1.5 },
    JSON.parse('{"__proto__":{"admin":true}}'),
  ];

  for (const input of invalidCases) {
    assert.throws(() => searchBooks(BOOKS, input), /Invalid arguments/);
  }
});

test('filterCatalog applies the UI allowlist and rejects unknown genres', () => {
  const fantasy = filterCatalog(BOOKS, { query: '', genre: 'Fantasy' });
  assert.ok(fantasy.length > 0);
  assert.ok(fantasy.every((book) => book.genres.includes('Fantasy')));
  assert.ok(fantasy.every((book) => Array.isArray(book.colors)));

  assert.throws(() => filterCatalog(BOOKS, { genre: 'Unknown genre' }), /Invalid arguments/);
  assert.throws(() => filterCatalog(BOOKS, { query: 'a'.repeat(101) }), /Invalid arguments/);
  assert.throws(() => filterCatalog(BOOKS, { extra: true }), /Invalid arguments/);
});

test('recommendBooks explains each recommendation', () => {
  const recommendations = recommendBooks(BOOKS, { mood: 'calm', limit: 3 });
  assert.ok(recommendations.length > 0);
  assert.ok(recommendations.length <= 3);
  assert.equal(recommendations[0].id, 'piranesi');
  assert.match(recommendations[0].reason, /calm/i);

  assert.throws(() => recommendBooks(BOOKS, { limit: 6 }), /Invalid arguments/);
  assert.throws(() => recommendBooks(BOOKS, { unknown: 1 }), /Invalid arguments/);
});

test('getBookDetails accepts an id or an exact title and rejects invalid input', () => {
  assert.equal(getBookDetails(BOOKS, 'piranesi')?.title, 'Piranesi');
  assert.equal(getBookDetails(BOOKS, 'Piranesi')?.id, 'piranesi');
  assert.equal(getBookDetails(BOOKS, 'does-not-exist'), null);
  assert.throws(() => getBookDetails(BOOKS, ''), /Invalid arguments/);
  assert.throws(() => getBookDetails(BOOKS, 42), /Invalid arguments/);
  assert.throws(() => getBookDetails(BOOKS, 'x'.repeat(121)), /Invalid arguments/);
});

test('book tools expose only the allowlisted schemas and run tool calls', async () => {
  const tools = createBookTools(BOOKS);
  const definitions = await tools.listTools();
  assert.deepEqual(definitions.map((tool) => tool.name), ['search_books', 'recommend_books', 'get_book_details']);
  assert.ok(definitions.every((tool) => tool.inputSchema.additionalProperties === false));

  const searchResult = JSON.parse(await tools.callTool('search_books', { mood: 'hopeful', limit: 2 }));
  assert.ok(searchResult.count > 0);
  assert.ok(searchResult.results.length <= 2);

  const details = JSON.parse(await tools.callTool('get_book_details', { id: 'dune' }));
  assert.equal(details.author, 'Frank Herbert');
});

test('book tools fail closed on unknown tools, missing args, extra fields and input mutation', async () => {
  const tools = createBookTools(BOOKS);

  await assert.rejects(() => tools.callTool('unknown_tool', {}), /Unknown tool/);
  await assert.rejects(() => tools.callTool('constructor', {}), /Unknown tool/);
  await assert.rejects(() => tools.callTool('search_books'), /Invalid arguments/);
  await assert.rejects(() => tools.callTool('search_books', []), /Invalid arguments/);
  await assert.rejects(() => tools.callTool('search_books', { limit: 2, extra: true }), /Invalid arguments/);
  await assert.rejects(() => tools.callTool('get_book_details', { id: 'dune', extra: true }), /Invalid arguments/);
  await assert.rejects(() => tools.callTool('get_book_details', { id: 'nope' }), /Book not found/);
  await assert.rejects(() => tools.callTool('get_book_details', { id: '<script>alert(1)</script>' }), (error) => {
    assert.match(error.message, /Book not found/);
    assert.equal(error.message.includes('<script>'), false);
    return true;
  });
});
