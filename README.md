# RepoFinder

**Find the code. Understand the project.**

RepoFinder is a zero-cost, installable Progressive Web App for discovering, evaluating, inspecting, comparing and organizing **real GitHub repositories**. It combines conventional GitHub search with on-device query intelligence, an explainable 100-point relevance score, a repository inspector, collections with personal notes, and an *optional* AI-assisted interpretation mode (your own OpenRouter key).

- **Category:** Developer tools / open-source discovery
- **Version:** 1.2.0 (custom app icon, creator wall, streamlined discover view)
- **Platform:** Progressive Web App (HTML5 + CSS3 + vanilla JavaScript, no build step, no backend)
- **Works without any API key.** AI is strictly optional.

---

## Features

### Discovery engine
- Real GitHub repository search via the official REST API (`/search/repositories`).
- **Smart search (Mode A, on-device, no key):** extracts languages, frameworks, functional requirements ("offline-first", "no backend", "permissive license", "beginner-friendly", …) and keywords from natural-language queries, then constructs multiple GitHub query strategies (primary → focused → broad) and merges + de-duplicates the results.
- **AI assist (Mode B, optional):** sends your request to OpenRouter and receives a *structured JSON interpretation* only. AI never invents repositories — GitHub is the single data source. If the provider fails, the app falls back to local interpretation automatically.
- Explainable **100-point ranking**: Requirement match 35 · Technology match 20 · Maintenance 15 · Documentation 10 · License suitability 10 · Community signals 10 (log-scaled and capped so stars never dominate). Every result shows score, classification (Strong / Good / Partial / Low match), why it matched, missing requirements, potential concerns, and unknown metadata is labelled *unknown* — never guessed.
- Advanced filters: language, license, min/max stars, min forks, last-updated window, repo size, archived status, fork handling, topics. Filters translate into real GitHub query qualifiers (`language:`, `stars:>=`, `pushed:>`, `topic:`, `archived:false`, …) plus defensive local post-filtering.
- Sorting by relevance score, stars, forks, or recent update; grid/list layouts; debounced live search; `AbortController` request cancellation; pagination; skeleton loaders; search-rate monitoring with reset countdown.

### Repository inspector
- Overview: full metadata, watchers, open issues, license, default branch, created/last-push dates, topics, archived/fork badges.
- **README viewer**: fetches the live README and renders headings, lists, tables, code blocks, links and images with a built-in, escape-first Markdown renderer. Raw HTML inside READMEs is displayed as plain text — never executed. Missing READMEs are handled gracefully.
- **File explorer**: browse the repository tree via the contents API, navigate folders with breadcrumbs, preview text files up to 512 KB (binary files and >1 MB files are never downloaded/previewed — you get a link to GitHub instead).
- **Technology inspection**: language byte breakdown, dependency/CI/manifest detection (package.json, Cargo.toml, go.mod, Dockerfile, GitHub Actions, …), framework-related topics.
- **Maintenance indicators**: last push, recent commits, contributors, archived status — presented as *signals, not a quality audit*.
- **Deep re-scoring**: re-computes your relevance score using README evidence.

### Personal workspace (all local)
- Save repositories to **collections** (rename, delete, move between collections, starter suggestions included but fully editable).
- Personal notes per repository; search across saved repos and notes.
- **Compare** up to four repositories side-by-side (score, stars, forks, language mix, license, activity, README availability, size, topics, homepage) with cached enrichment calls.
- **Search history** (re-run, delete, clear; disable in Settings).
- **Export/import**: full JSON backup (validated before it touches your data) and CSV export of saved repositories.

### PWA & offline
- Valid web app manifest + service worker: installable, offline app shell, versioned caches, safe update prompt.
- Search results, READMEs and repository details are cached (auto-expiring, IndexedDB + SW runtime cache); **authenticated API responses are never cached**.
- Offline state is clearly distinguished (Cached badges + banners) — fresh GitHub discovery requires internet.

---

## Security & privacy

- No account, no tracking, no sync. All personal data lives in your browser (IndexedDB; theme and an *optional* remembered token in localStorage).
- Tokens and API keys are held **in memory by default**; "remember" persistence is opt-in and clearly warned about. Keys are sent **only** to `api.github.com` / `openrouter.ai` as Authorization headers — never in URLs, never logged, and requests carrying an Authorization header are never written to any cache.
- All rendering is DOM-safe: repository content, README Markdown and AI responses are treated as untrusted input. No `eval`, no arbitrary code execution, external links use `rel="noopener noreferrer nofollow"`, URLs are scheme-validated.
- Imported JSON is structurally validated before any local data is modified.

## GitHub API quota

| Mode | Search | Core |
| --- | --- | --- |
| Anonymous | 10 requests/minute | 60 requests/hour |
| With a free personal token | 30/minute | 5,000/hour |

RepoFinder shows live remaining quota in the header and Settings, warns when it runs low, and handles 403/429 resets with a countdown. Caching is used aggressively to avoid wasting quota. Adding a token is **optional** and unlocks no features besides quota.

## Optional AI (OpenRouter)

1. Settings → *AI assistance* → enable, paste your OpenRouter key (`sk-or-…`), pick a model (or a custom model ID).
2. On the Discover page switch to **AI assist**.
3. AI translates your request into search constraints only. Depending on your OpenRouter plan/model, **usage may incur charges on your account** — RepoFinder makes no AI calls until you provide your own key, and everything works fully without it.

## Run locally

Any static file server works — no build step:

```bash
cd RepoFinder
python3 -m http.server 8080
# open http://localhost:8080
```

Opening `index.html` directly from disk also works for searching (GitHub's API allows CORS), but service-worker/offline features require `http://localhost` or HTTPS.

## Deploy to GitHub Pages (free)

1. Create a GitHub repository (e.g. `username/repofinder`).
2. Copy **the contents of this folder** into the repository root (`index.html` must sit at the root).
3. Commit and push:
   ```bash
   git init
   git add .
   git commit -m "RepoFinder 1.0"
   git branch -M main
   git remote add origin https://github.com/<username>/repofinder.git
   git push -u origin main
   ```
4. Repository → **Settings → Pages** → Source: *Deploy from a branch* → Branch: `main`, folder: `/ (root)` → Save.
5. Your app is live at `https://<username>.github.io/repofinder/` within a few minutes. The service worker and manifest use relative paths, so any sub-path hosting works without changes.

To update the app later: bump `VERSION` in `sw.js` (and the version in Settings → About), push, and users get an "update ready" toast.

## Project structure

```
RepoFinder/
├── index.html            # app + all modules (AppController, GitHubClient, SearchEngine,
│                         # QueryParser, RankingEngine, AIAdapter, RepositoryInspector,
│                         # ComparisonEngine, StorageManager, ExportManager, PWAController,
│                         # ThemeManager, MarkdownRenderer, SavedController, HistoryController)
├── sw.js                 # service worker (versioned caches, offline shell, safe updates)
├── manifest.webmanifest  # PWA manifest
├── assets/
│   ├── icon-192.png      # PWA icons (maskable variants included)
│   └── icon-512.png
└── README.md
```

No runtime dependencies: icons are inline Lucide-style SVG paths; the Markdown renderer is built-in; everything else is the browser platform (IndexedDB, localStorage, Service Workers, Fetch, AbortController).

## Troubleshooting

- **"Search quota low / rate limit"** — wait for the reset countdown shown in the error, or add a free token in Settings.
- **"Invalid GitHub token"** — remove or fix the token in Settings; anonymous mode keeps working.
- **Offline** — saved repositories, collections, notes, history and cached details remain available; live discovery resumes when you are back online.
- **Storage warnings** — if IndexedDB is unavailable (private mode on some browsers), RepoFinder falls back to in-memory storage and warns you that data will not persist.

---

*RepoFinder does not claim features that are not evidenced by real GitHub data. Ranking components that cannot be verified from available metadata are marked as unknown.*
