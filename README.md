# Shelfwise

An open-source book catalog with an AI librarian powered by [TensorPass AI Connect](https://github.com/tensorpass/aiconnect).

Browse eighteen curated books, filter them by genre or mood, and open the chat bubble in the bottom-right corner for a recommendation. The model calls this project's own allowlisted tools (`search_books`, `recommend_books`, `get_book_details`) before it answers. Answers run on the visitor's own AI account: this site holds no provider key and pays nothing per answer.

## Features

- Static HTML, CSS and vanilla JavaScript with no build step and no runtime dependencies.
- A responsive catalog with live text search, genre filters, sorting and a details dialog.
- Three local tools wired into `<aiconnect-chat>` through the AI Connect Web Components `tools` property.
- VSA slices documented in [`MAP.md`](MAP.md) and validated in CI with `npm run slices:check -- --strict`.
- Default-deny controls for the browser modules, AI tools, local static server and GitHub Pages artifact; evidence is in [`docs/default-deny.md`](docs/default-deny.md).

## Run locally

```bash
npm start
```

`npm start` builds the explicit public allowlist into `dist/` and serves it at http://localhost:5173 with fixed security headers, allowlisted routes and `GET`/`HEAD` only.

To try the AI chat with AI Wallet, install [AI Wallet](https://tensorpass.app/wallet), connect an AI account, and open the page in Chrome, Edge, Brave, Opera or Firefox. Inside an editor preview frame, open the page in its own tab so the wallet can reach it.

## Test and verify

```bash
npm test
npm run slices:check -- --strict
npm run build
```

- `npm test` runs the slice tests, including denial cases for catalog input, UI input, AI Connect configuration and the local HTTP server.
- `npm run slices:check -- --strict` validates `MAP.md` against the slices on disk and resolves every dependency.
- `npm run build` copies only the files declared in `slices/static-host/public-files.js` into `dist/`.

## TensorPass site key

The site key lives in `slices/ai-connect/config.js`. It is public and is validated at runtime against `tpk_...` format before AI Connect is loaded. A missing or malformed key fails closed and does not inject the external script.

The root domain `https://kenny-adb.github.io/` also serves this site for TensorPass domain verification, with `/.well-known/tensorpass-site.txt` hosted from the separate `Kenny-ADB.github.io` repository.

## Project structure

```text
.
├── index.html                  page shell and <aiconnect-chat> element
├── main.js                     composition root
├── MAP.md                      slice map (single mapped source of truth)
├── manifest.webmanifest        PWA manifest
├── icon.png                    app icon
├── scripts/
│   └── check-slices.mjs        MAP.md validator for slices:check
├── docs/
│   └── default-deny.md         default-deny evidence and allowlists
├── slices/
│   ├── catalog/                books, search, recommendations, details, AI tools, tests
│   ├── catalog-ui/             view model, DOM UI, styles, tests
│   ├── ai-connect/             site key config, controlled AI Connect loader, Chat launcher, tests
│   ├── scroll-reveal/          once-per-load scroll reveal animations, tests
│   └── static-host/            public allowlist, dist build, fail-closed HTTP server, tests
└── .github/workflows/          CI and GitHub Pages deployment
```

## Deploying

Pushes to `main` run CI and deploy the allowlisted `dist/` artifact to GitHub Pages via `.github/workflows/pages.yml`. Pull requests run the same verification in `.github/workflows/ci.yml`.

## License

MIT
