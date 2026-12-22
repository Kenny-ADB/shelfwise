# Shelfwise

An open-source book catalog with an AI librarian powered by [TensorPass AI Connect](https://github.com/tensorpass/aiconnect).

Browse eighteen curated books, filter them by genre or mood, and open the chat bubble in the bottom-right corner for a recommendation. The model calls this project's own tools (`search_books`, `recommend_books`, `get_book_details`) before it answers, so it only recommends books that exist in the catalog. Answers run on the visitor's own AI account: this site holds no provider key and pays nothing per answer.

## Features

- Static HTML, CSS and vanilla JavaScript with no build step and no dependencies.
- A responsive catalog with live text search, genre filters, sorting and a details dialog.
- Three local tools wired into `<aiconnect-chat>` through the Web Components `tools` property.
- Unit tests for the catalog search and tool layer using `node --test`.
- A tiny zero-dependency static server for local development.

## Run locally

```bash
npm start
```

Open http://localhost:5173.

To try the AI chat with AI Wallet, install [AI Wallet](https://tensorpass.app/wallet), connect an AI account, and open the page in Chrome, Edge, Brave, Opera or Firefox. Inside an editor preview frame, open the page in its own tab so the wallet can reach it.

## Add a TensorPass site key

A site key is optional. It enables free answers (3 per visitor per 24 hours), Sign in with TensorPass, Explore and the connector for sites without the wallet extension.

1. Sign in at https://plan.tensorpass.app/sites and create a key for `localhost` and your production domain.
2. Put the key in `config.js`:

```js
window.SHELFWISE_CONFIG = {
  siteKey: 'tpk_...',
};
```

The key is public and belongs in the page's code. The page loads the AI Connect elements script from jsDelivr with that key as `data-site-key`.

## How the AI Connect integration works

`index.html` renders the `<aiconnect-chat>` popup. `src/app.js` assigns an object with `listTools()` and `callTool(name, args)` to the element's `tools` property before injecting the AI Connect elements script, as documented in the AI Connect Web Components guide. The popup supplies its own floating button, connect window, conversation UI and tool-call cards.

The system prompt tells the model to search the catalog before recommending and to answer in the visitor's language.

### Tools

| Tool | What it does |
| --- | --- |
| `search_books` | Filters by query, genre, mood, maximum pages and minimum rating. |
| `recommend_books` | Returns up to five matches with a short reason for each pick. |
| `get_book_details` | Looks up one book by id or exact title. |

## Project structure

```text
.
├── index.html            page shell and <aiconnect-chat> element
├── styles.css            catalog, modal and responsive styles
├── config.js             optional TensorPass site key
├── server.mjs            zero-dependency local static server
├── src/
│   ├── app.js            catalog UI, filters and AI Connect loader
│   ├── books.js          catalog dataset
│   └── tools.js          search, recommendations and tool definitions
└── tests/
    └── tools.test.js     node --test suite for the tool layer
```

## Tests

```bash
npm test
```

## Deploying

The page is fully static, so it works on GitHub Pages, Netlify, Cloudflare Pages or any static host. If you deploy under a subpath, keep the relative paths in `index.html` and `src/app.js` intact.

## License

MIT
