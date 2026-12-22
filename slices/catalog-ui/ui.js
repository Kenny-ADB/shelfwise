import { BOOKS } from '../catalog/books.js';
import {
  CATALOG_SIZE,
  GENRE_FILTERS,
  createCatalogState,
  parseGenreInput,
  parseQueryInput,
  parseSortInput,
  selectBooks,
} from './view-model.js';

const element = (document, tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = String(text);
  return node;
};

const safeColor = (value, fallback) => (
  typeof value === 'string' && /^#[0-9a-fA-F]{6}$/.test(value) ? value : fallback
);

const luminance = (hex) => {
  const value = Number.parseInt(hex.slice(1), 16);
  const red = (value >> 16) & 255;
  const green = (value >> 8) & 255;
  const blue = value & 255;
  return (0.299 * red + 0.587 * green + 0.114 * blue) / 255;
};

const coverInk = (book) => {
  const colors = [safeColor(book.colors?.[0], '#f39237'), safeColor(book.colors?.[1], '#f26b00')];
  const average = colors.reduce((total, color) => total + luminance(color), 0) / colors.length;
  return average > 0.6 ? '#2f261d' : '#fffaf2';
};

const buildCover = (document, book, size) => {
  const cover = element(document, 'div', `book-cover book-cover--${size}`);
  cover.style.setProperty('--cover-a', safeColor(book.colors?.[0], '#f39237'));
  cover.style.setProperty('--cover-b', safeColor(book.colors?.[1], '#f26b00'));
  cover.style.setProperty('--cover-ink', coverInk(book));
  cover.append(
    element(document, 'span', 'book-cover__genre', book.genres[0]),
    element(document, 'span', 'book-cover__title', book.title),
    element(document, 'span', 'book-cover__author', book.author),
  );
  return cover;
};

const buildCard = (document, book) => {
  const card = element(document, 'article', 'book-card');
  card.dataset.id = book.id;
  card.tabIndex = 0;
  card.setAttribute('role', 'button');
  card.setAttribute('aria-label', `View details for ${book.title}`);

  const body = element(document, 'div', 'book-card__body');
  const meta = element(document, 'div', 'book-card__meta');
  const rating = element(document, 'span', 'rating', `★ ${book.rating.toFixed(1)}`);
  rating.setAttribute('aria-label', `Rated ${book.rating} out of 5`);
  meta.append(
    rating,
    element(document, 'span', '', `${book.pages} pages`),
    element(document, 'span', '', book.year),
  );

  const tags = element(document, 'div', 'tags');
  for (const tag of book.tags.slice(0, 3)) tags.append(element(document, 'span', 'tag', tag));

  body.append(
    meta,
    element(document, 'h3', '', book.title),
    element(document, 'p', 'book-card__author', `by ${book.author}`),
    element(document, 'p', 'book-card__blurb', book.blurb),
    tags,
  );
  card.append(buildCover(document, book, 'card'), body);
  return card;
};

export function mountCatalogUi(document) {
  const grid = document.getElementById('book-grid');
  const count = document.getElementById('result-count');
  const search = document.getElementById('search-input');
  const filters = document.getElementById('genre-filters');
  const sort = document.getElementById('sort-select');
  const emptyState = document.getElementById('empty-state');
  const modal = document.getElementById('book-modal');
  const modalBody = document.getElementById('modal-body');
  const modalClose = document.getElementById('modal-close');

  if ([grid, count, search, filters, sort, emptyState, modal, modalBody, modalClose].some((node) => !node)) {
    throw new Error('Catalog UI unavailable.');
  }
  if (typeof modal.showModal !== 'function') throw new Error('Catalog UI unavailable.');

  const state = createCatalogState();

  const render = () => {
    const books = selectBooks(state);
    grid.replaceChildren(...books.map((book) => buildCard(document, book)));
    emptyState.hidden = books.length > 0;
    grid.hidden = books.length === 0;
    count.textContent = books.length === CATALOG_SIZE
      ? `Showing all ${CATALOG_SIZE} books`
      : `Showing ${books.length} of ${CATALOG_SIZE} books`;
  };

  const renderFilters = () => {
    const buttons = GENRE_FILTERS.map((genre) => {
      const button = element(document, 'button', 'filter-chip', genre);
      button.type = 'button';
      button.dataset.genre = genre;
      button.setAttribute('aria-pressed', String(genre === state.genre));
      return button;
    });
    filters.replaceChildren(...buttons);
  };

  const openBook = (id) => {
    if (typeof id !== 'string' || id.length === 0 || id.length > 80) return;
    const book = BOOKS.find((item) => item.id === id);
    if (!book) return;

    const content = element(document, 'div', 'modal__content');
    const title = element(document, 'h2', '', book.title);
    title.id = 'modal-title';
    const stats = element(document, 'div', 'modal__stats');
    stats.append(
      element(document, 'span', 'rating', `★ ${book.rating.toFixed(1)}`),
      element(document, 'span', '', `${book.pages} pages`),
    );

    const moods = element(document, 'div', 'tags');
    for (const mood of book.mood) moods.append(element(document, 'span', 'tag', mood));
    const moodGroup = element(document, 'div', 'modal__group');
    moodGroup.append(element(document, 'h3', '', 'Moods'), moods);

    const tags = element(document, 'div', 'tags');
    for (const tag of book.tags) tags.append(element(document, 'span', 'tag', tag));
    const tagGroup = element(document, 'div', 'modal__group');
    tagGroup.append(element(document, 'h3', '', 'Tags'), tags);

    content.append(
      element(document, 'p', 'eyebrow', book.genres.join(' · ')),
      title,
      element(document, 'p', 'modal__author', `by ${book.author} · ${book.year}`),
      stats,
      element(document, 'p', 'modal__blurb', book.blurb),
      moodGroup,
      tagGroup,
    );

    modalBody.replaceChildren(buildCover(document, book, 'detail'), content);
    if (!modal.open) modal.showModal();
  };

  filters.addEventListener('click', (event) => {
    const button = event.target?.closest?.('[data-genre]');
    if (!button) return;
    const nextGenre = parseGenreInput(button.dataset.genre);
    if (nextGenre === null) return;
    state.genre = nextGenre;
    filters.querySelectorAll('[data-genre]').forEach((item) => {
      item.setAttribute('aria-pressed', String(item.dataset.genre === state.genre));
    });
    render();
  });

  search.addEventListener('input', () => {
    const nextQuery = parseQueryInput(search.value);
    if (nextQuery === null) return;
    state.query = nextQuery;
    render();
  });

  sort.addEventListener('change', () => {
    const nextSort = parseSortInput(sort.value);
    if (nextSort === null) {
      sort.value = state.sort;
      return;
    }
    state.sort = nextSort;
    render();
  });

  grid.addEventListener('click', (event) => {
    const card = event.target?.closest?.('[data-id]');
    if (card) openBook(card.dataset.id);
  });

  grid.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    const card = event.target?.closest?.('[data-id]');
    if (!card) return;
    event.preventDefault();
    openBook(card.dataset.id);
  });

  modalClose.addEventListener('click', () => modal.close());
  modal.addEventListener('click', (event) => {
    if (event.target === modal) modal.close();
  });

  renderFilters();
  render();
}
