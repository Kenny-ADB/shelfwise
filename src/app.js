import { BOOKS, GENRES } from './books.js';
import { createBookTools } from './tools.js';

const grid = document.getElementById('book-grid');
const count = document.getElementById('result-count');
const search = document.getElementById('search-input');
const filters = document.getElementById('genre-filters');
const sort = document.getElementById('sort-select');
const emptyState = document.getElementById('empty-state');
const modal = document.getElementById('book-modal');
const modalBody = document.getElementById('modal-body');
const modalClose = document.getElementById('modal-close');

const normalize = (value) => String(value ?? '')
  .normalize('NFD')
  .replace(/\p{Diacritic}/gu, '')
  .toLowerCase()
  .trim();

const state = {
  query: '',
  genre: 'All',
  sort: 'featured',
};

const escapeHtml = (value) => String(value)
  .replaceAll('&', '&amp;')
  .replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;')
  .replaceAll('"', '&quot;')
  .replaceAll("'", '&#39;');

const luminance = (hex) => {
  const value = Number.parseInt(hex.slice(1), 16);
  const red = (value >> 16) & 255;
  const green = (value >> 8) & 255;
  const blue = value & 255;
  return (0.299 * red + 0.587 * green + 0.114 * blue) / 255;
};

const coverInk = (book) => {
  if (book.ink) return book.ink;
  const average = book.colors.reduce((total, color) => total + luminance(color), 0) / book.colors.length;
  return average > 0.6 ? '#2f261d' : '#fffaf2';
};

const coverMarkup = (book, size = 'card') => `
  <div class="book-cover book-cover--${size}" style="--cover-a: ${book.colors[0]}; --cover-b: ${book.colors[1]}; --cover-ink: ${coverInk(book)};">
    <span class="book-cover__genre">${escapeHtml(book.genres[0])}</span>
    <span class="book-cover__title">${escapeHtml(book.title)}</span>
    <span class="book-cover__author">${escapeHtml(book.author)}</span>
  </div>
`;

const cardMarkup = (book) => `
  <article class="book-card" data-id="${escapeHtml(book.id)}" tabindex="0" role="button" aria-label="View details for ${escapeHtml(book.title)}">
    ${coverMarkup(book)}
    <div class="book-card__body">
      <div class="book-card__meta">
        <span class="rating" aria-label="Rated ${book.rating} out of 5">★ ${book.rating.toFixed(1)}</span>
        <span>${book.pages} pages</span>
        <span>${book.year}</span>
      </div>
      <h3>${escapeHtml(book.title)}</h3>
      <p class="book-card__author">by ${escapeHtml(book.author)}</p>
      <p class="book-card__blurb">${escapeHtml(book.blurb)}</p>
      <div class="tags">
        ${book.tags.slice(0, 3).map((tag) => `<span class="tag">${escapeHtml(tag)}</span>`).join('')}
      </div>
    </div>
  </article>
`;

const matchesQuery = (book, query) => {
  const terms = normalize(query).split(/\s+/).filter(Boolean);
  if (terms.length === 0) return true;
  const haystack = normalize([
    book.title,
    book.author,
    book.year,
    book.genres.join(' '),
    book.mood.join(' '),
    book.tags.join(' '),
    book.blurb,
  ].join(' '));
  return terms.every((term) => haystack.includes(term));
};

const visibleBooks = () => {
  const books = BOOKS.filter((book) => {
    if (!matchesQuery(book, state.query)) return false;
    if (state.genre !== 'All' && !book.genres.includes(state.genre)) return false;
    return true;
  });

  return books.sort((left, right) => {
    if (state.sort === 'title') return left.title.localeCompare(right.title);
    if (state.sort === 'pages') return left.pages - right.pages;
    if (state.sort === 'newest') return right.year - left.year;
    return right.rating - left.rating;
  });
};

const render = () => {
  const books = visibleBooks();
  grid.innerHTML = books.map(cardMarkup).join('');
  emptyState.hidden = books.length > 0;
  grid.hidden = books.length === 0;
  count.textContent = books.length === BOOKS.length
    ? `Showing all ${BOOKS.length} books`
    : `Showing ${books.length} of ${BOOKS.length} books`;
};

const renderFilters = () => {
  const items = ['All', ...GENRES];
  filters.innerHTML = items.map((genre) => `
    <button class="filter-chip" type="button" data-genre="${escapeHtml(genre)}" aria-pressed="${genre === state.genre}">
      ${escapeHtml(genre)}
    </button>
  `).join('');
};

const openBook = (id) => {
  const book = BOOKS.find((item) => item.id === id);
  if (!book) return;
  modalBody.innerHTML = `
    ${coverMarkup(book, 'detail')}
    <div class="modal__content">
      <p class="eyebrow">${escapeHtml(book.genres.join(' · '))}</p>
      <h2 id="modal-title">${escapeHtml(book.title)}</h2>
      <p class="modal__author">by ${escapeHtml(book.author)} · ${book.year}</p>
      <div class="modal__stats">
        <span class="rating">★ ${book.rating.toFixed(1)}</span>
        <span>${book.pages} pages</span>
      </div>
      <p class="modal__blurb">${escapeHtml(book.blurb)}</p>
      <div class="modal__group">
        <h3>Moods</h3>
        <div class="tags">${book.mood.map((item) => `<span class="tag">${escapeHtml(item)}</span>`).join('')}</div>
      </div>
      <div class="modal__group">
        <h3>Tags</h3>
        <div class="tags">${book.tags.map((item) => `<span class="tag">${escapeHtml(item)}</span>`).join('')}</div>
      </div>
    </div>
  `;
  modal.showModal();
};

const attachAiConnect = () => {
  const chat = document.getElementById('ai-chat');
  chat.tools = createBookTools(BOOKS);

  const config = window.SHELFWISE_CONFIG || {};
  const script = document.createElement('script');
  script.src = 'https://cdn.jsdelivr.net/npm/@tensorpass/aiconnect-elements@0.1/dist/aiconnect-elements.js';
  script.defer = true;
  if (config.siteKey) script.dataset.siteKey = config.siteKey;
  document.head.appendChild(script);
};

filters.addEventListener('click', (event) => {
  const button = event.target.closest('[data-genre]');
  if (!button) return;
  state.genre = button.dataset.genre;
  filters.querySelectorAll('[data-genre]').forEach((item) => {
    item.setAttribute('aria-pressed', String(item.dataset.genre === state.genre));
  });
  render();
});

search.addEventListener('input', () => {
  state.query = search.value;
  render();
});

sort.addEventListener('change', () => {
  state.sort = sort.value;
  render();
});

grid.addEventListener('click', (event) => {
  const card = event.target.closest('[data-id]');
  if (card) openBook(card.dataset.id);
});

grid.addEventListener('keydown', (event) => {
  if (event.key !== 'Enter' && event.key !== ' ') return;
  const card = event.target.closest('[data-id]');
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
attachAiConnect();
