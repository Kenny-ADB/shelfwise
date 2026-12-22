import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CATALOG_SIZE,
  GENRE_FILTERS,
  SORT_OPTIONS,
  createCatalogState,
  parseGenreInput,
  parseQueryInput,
  parseSortInput,
  selectBooks,
} from './view-model.js';

test('default state selects every book sorted by rating', () => {
  const books = selectBooks(createCatalogState());
  assert.equal(books.length, CATALOG_SIZE);
  for (let index = 1; index < books.length; index += 1) {
    assert.ok(books[index - 1].rating >= books[index].rating);
  }
});

test('selectBooks applies allowlisted query, genre and sort values', () => {
  const filtered = selectBooks({ query: 'Piranesi', genre: 'Fantasy', sort: 'title' });
  assert.equal(filtered.length, 1);
  assert.equal(filtered[0].id, 'piranesi');

  const shortest = selectBooks({ query: '', genre: 'All', sort: 'pages' });
  for (let index = 1; index < shortest.length; index += 1) {
    assert.ok(shortest[index - 1].pages <= shortest[index].pages);
  }

  const newest = selectBooks({ query: '', genre: 'All', sort: 'newest' });
  for (let index = 1; index < newest.length; index += 1) {
    assert.ok(newest[index - 1].year >= newest[index].year);
  }
});

test('UI input guards reject values outside the allowlist', () => {
  assert.equal(parseQueryInput('  Piranesi  '), 'Piranesi');
  assert.equal(parseQueryInput('a'.repeat(101)), null);
  assert.equal(parseQueryInput('bad\u0000query'), null);
  assert.equal(parseQueryInput(42), null);

  assert.equal(parseSortInput('title'), 'title');
  assert.equal(parseSortInput('rating desc'), null);
  assert.equal(parseSortInput('__proto__'), null);
  assert.equal(parseSortInput(2), null);

  assert.equal(parseGenreInput('All'), 'All');
  assert.equal(parseGenreInput('Fantasy'), 'Fantasy');
  assert.equal(parseGenreInput('Unknown'), null);
  assert.equal(parseGenreInput(null), null);

  assert.deepEqual(SORT_OPTIONS, ['featured', 'title', 'pages', 'newest']);
  assert.equal(GENRE_FILTERS[0], 'All');
});

test('selectBooks rejects invalid state objects instead of guessing', () => {
  assert.throws(() => selectBooks(null), /Invalid catalog state/);
  assert.throws(() => selectBooks({ query: '', genre: 'All', sort: 'evil' }), /Invalid catalog state/);
  assert.throws(() => selectBooks({ query: '', genre: 'Unknown', sort: 'featured' }), /Invalid catalog state/);
});
