# The Narrative Capture — Binadamu Global

A lightweight single‑page web app to record short narrative audio answers, name the file, and download it for submission.

## Features
* One‑click record / stop with pause & resume
* Live waveform visualizer
* Automatic gain + light compression (improves quiet mobile recordings)
* File size safety limit (10 MB) with user messaging
* Multi‑language (English / Spanish) via simple data attribute translation system
* Playback speed controls (1x, 1.25x, 1.5x, 2x)
* Filename sanitization and timestamp default
* Keyboard shortcuts: Space (record/stop), P (pause/resume), ESC (close modal)
* Accessible labels, aria-live status updates, and fallbacks for unsupported browsers

## Tech Stack
* HTML + Tailwind CDN (will migrate to compiled Tailwind in production build step)
* Vanilla ES Modules (`/js` folder modularized)
* MediaRecorder + Web Audio API
* Playwright for end‑to‑end tests
* GitHub Actions CI (lint + E2E cross-browser-ready via Chromium by default)

## Project Structure
```
index.html
css/
	styles.css            # Custom fonts and small overrides
js/
	main.js               # App bootstrap / event wiring
	state.js              # Central mutable state
	dom.js                # Cached DOM references
	translations.js       # i18n dictionary
	i18n.js               # Language switching logic
	recorder.js           # Recording, AGC, visualizer logic
	utils.js              # Helpers (format time, canvas resize)
tests/                  # Playwright specs
	recording.spec.js
	pause_resume.spec.js
	limit.spec.js
.github/workflows/ci.yml # CI pipeline
```

## Installation
```bash
npm install
```

### Run local dev server
```bash
npm start
```
Serves the folder at http://localhost:5500 (via `http-server`).

Open `http://localhost:5500/index.html` and allow microphone permission.

## NPM Scripts
| Script | Purpose |
| ------ | ------- |
| `npm start` | Start static dev server (port 5500) |
| `npm run lint` | ESLint scan |
| `npm run lint:fix` | Auto-fix lint issues |
| `npm run format` | Prettier formatting |
| `npm run test:e2e` | Playwright E2E tests |
| `npm run build:css` | (Planned) Tailwind CLI build (after config added) |

## Testing (Playwright)
Playwright is configured to:
* Auto-start the static server before tests
* Use fake media devices + auto mic permission (`--use-fake-device-for-media-stream`)
* Retain trace, video, screenshot artifacts on failure

Run tests:
```bash
npm run test:e2e
```
Show an HTML report (after a run):
```bash
npx playwright show-report
```

### Test Coverage (current specs)
| Spec | Scenario |
| ---- | -------- |
| `recording.spec.js` | Basic record → stop → playback visible |
| `recording.spec.js` | Language switch EN/ES |
| `recording.spec.js` | Playback speed change |
| `pause_resume.spec.js` | Pause then resume updates status |
| `limit.spec.js` | Synthetic 10MB limit stop message |

## Continuous Integration
Workflow: `.github/workflows/ci.yml`
Steps:
1. Checkout
2. Node setup (caching `npm`)
3. Install dependencies (`npm ci`)
4. Install Playwright browsers
5. Lint
6. E2E tests
7. Upload Playwright report artifact on every run (pass/fail)

Add a status badge after your first push:
```markdown
![CI](https://github.com/<your-username>/<repo>/actions/workflows/ci.yml/badge.svg)
```

## Tailwind Production Build (Planned)
Currently using the CDN JIT script. For production you will:
1. Add `tailwind.config.js` with content paths (`index.html`, `js/**/*.js`).
2. Create `src/input.css` with:
	 ```css
	 @tailwind base;
	 @tailwind components;
	 @tailwind utilities;
	 ```
3. Run: `npm run build:css`
4. Replace the CDN `<script>` with `<link rel="stylesheet" href="/css/tailwind.css">`.

## Accessibility Notes
* Live region (`aria-live="polite"`) for recording status.
* Distinct focusable controls / high contrast buttons.
* Language switching updates `lang` attribute for screen readers.
* Planned: focus trap & aria roles for confirmation modal.

## Roadmap / Next Steps
| Priority | Item |
| -------- | ---- |
| High | Compile Tailwind & purge unused classes |
| High | Add production meta tags (description, OpenGraph) |
| Medium | PWA manifest + service worker for offline use |
| Medium | Modal focus trap + `role="dialog"` |
| Medium | Size usage indicator (MB used / remaining) |
| Low | Persist language preference via `localStorage` |
| Low | Analytics event for completion (optional) |

## Production & Deployment

### 1. Prepare production build
```
npm install
npm run build:prod
```
Outputs: `css/tailwind.css` minificado + favicons optimizados.

### 2. Initialize Git (if not yet)
```
git init
git add .
git commit -m "chore: initial commit"
```

### 3. Create GitHub repo & push
```
git remote add origin https://github.com/<user>/<repo>.git
git branch -M main
git push -u origin main
```

### 4. Enable GitHub Pages
In GitHub repo Settings → Pages:
* Source: Deploy from a branch
* Branch: `main` / root (`/`)
* Save (URL will be shown after a minute)

Because this is a static app (no build step on Pages) everything needed must live at repo root.

### 5. (Optional) Add custom domain
In Pages settings set your domain (e.g. `capture.example.com`). Add a `CNAME` DNS record pointing to `<user>.github.io`.

Also commit a `CNAME` file at repo root containing only the domain:
```
capture.example.com
```

### 6. Cache headers (optional improvement)
GitHub Pages provides basic caching; for fine‑grained control you would need a CDN layer (Cloudflare) to set:
* HTML: `Cache-Control: no-cache`
* CSS/JS hashed (future): `Cache-Control: public,max-age=31536000,immutable`

### 7. Post‑deployment checks
```
npm run audit:lighthouse
npm run audit:lighthouse:pwa-legacy
```
Confirm scores & that service worker / manifest load under the Pages URL.

### 8. Versioning
Increment `version` using semantic versioning (e.g. `0.3.0` for new features, patch for fixes) and create a Git tag:
```
git tag -a v0.3.0 -m "v0.3.0"
git push origin v0.3.0
```

### 9. Release checklist
* `npm run lint` clean
* `npm run test:e2e` passing
* `npm run build:prod` executed
* Lighthouse performance & accessibility ≥ defined target
* PWA audits passing (legacy script for splash-screen check)
* README updated

### 10. Future enhancement
Add GitHub Action workflow to auto-run `build:prod` + Lighthouse CI and (optionally) push artifacts to a `gh-pages` branch if you move the source under `src/` later.

## Contributing
1. Fork & clone
2. `npm install`
3. Create a feature branch
4. Commit with conventional message style (e.g., `feat: add X`)
5. Push & open PR (CI will run automatically)

## License
Currently proprietary to Binadamu Global (add explicit license file if you decide to open source).

---
Feel free to request automation of the Tailwind build or PWA setup next.
