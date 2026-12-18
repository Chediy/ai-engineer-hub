# AI Engineer Hub

A static, dependency-free website that guides software engineers through the AI engineer path:
LLMs, prompt engineering, RAG, agentic AI, agent harnesses, open & local models, LLMOps, safety and the Forward Deployed Engineer (FDE) track.

The site is a **gateway**: it explains ideas in plain words and points to the right courses. It hosts no tutorials or code to copy. Hands-on practice happens in the linked courses.

## Features
- **Roadmap**: 3 stages (Beginner → Intermediate → Professional) with steps linked to resources
- **Course library**: 174 curated resources, filterable by level, topic, provider, format, cost and status; search (`/` shortcut). Extra filters fold away on phones
- **By provider**: Anthropic, Google, OpenAI, Microsoft, Meta, Hugging Face, DeepLearning.AI, AWS, NVIDIA, Mistral, LangChain, Palantir, standards & regulators, universities, community
- **Prerequisites on every course**: what to know or have before starting (Python, math, API key, GPU…), translated and searchable
- **Contact form**: visitors report broken links, corrections or course ideas; messages arrive by email
- **Core concepts**: original explainers + flow diagrams for LLMs, RAG, Agents and Harness, with hand-picked courses per level
- **Open & local models (theory)**: why they matter, key ideas (open weights, quantization, memory, MoE, licenses…), what runs on which hardware, open model families, and links to deployment courses by level
- **Harness AI engineering**: everything around the model, as an interactive 7-layer stack (models → gateways → data → tools & protocols → agents → automation & workflows → apps) plus a cross-cutting ops layer (evals, observability, guardrails, security, cost); then a zoom into the agent harness, frameworks to study and design rules
- **FDE track**: what a Forward Deployed Engineer does, how the role compares, 6 skill pillars and an 8-step learning path
- **Smart quiz**: 81 questions (incl. automation, harness & FDE); adaptive difficulty, topic drills, level challenges; level estimate + course recommendations + mistake review
- **Progress tracking**: done/saved items and quiz history in `localStorage` (never leaves the browser); export as JSON
- Dark/light theme, responsive, keyboard-friendly, `prefers-reduced-motion` support

## For AI agents
The page is rendered with JavaScript, so the same content is also published as static files that agents can read directly:

| File | What |
|---|---|
| `llms.txt` | Short Markdown guide to the site ([llmstxt.org](https://llmstxt.org) format): sections, deep-link syntax, data files |
| `llms-full.txt` | Everything in Markdown: roadmap, FDE path, concepts, local-AI ideas and the full catalog |
| `api/courses.json` | Every resource with metadata and EN/FR/DE descriptions |
| `api/paths.json` | Roadmap stages and the FDE learning path, with linked resources |
| `sitemap.xml`, `robots.txt` | Crawling: all agents welcome |

The page also has JSON-LD (`schema.org` Course list), a static catalog visible without JavaScript, and deep links: `?topic=fde&level=beginner#courses`, `?course=<id>#courses`, `?concept=rag#concepts`, `?lang=fr`. Filters update the URL as you click. Course cards are `<article id="course-<id>" data-level data-topics data-provider>`.

**These files are generated, so after any content change, run:**
```bash
node tools/build-agent-files.js           # regenerate
node tools/build-agent-files.js --check   # CI: fails if out of date
```

## Run locally
Open `index.html` directly, or serve the folder:
```bash
npx serve .        # or: python -m http.server 8000
```

## Deploy
It's plain static files, so any static host works:
- **GitHub Pages**: push to a repo → Settings → Pages → deploy from branch `main` / root
- **Netlify / Vercel / Cloudflare Pages**: import the repo, no build command, output dir `.`

## Editing content
| What | File |
|---|---|
| Courses, providers, roadmap, models, local-AI ideas, hardware, FDE track, news sources | `assets/js/data.js` |
| Quiz questions (`a` = index of correct option; options are shuffled at runtime) | `assets/js/quiz-data.js` |
| Concept explainers, harness content | `assets/js/content.js` |

Add a course with one line in `data.js` (then run `node tools/build-agent-files.js` and `node tools/check-i18n.js`):
```js
c("my-id", "Title", "providerKey", "beginner|intermediate|professional", ["rag", "agents"], "course", "free", "2h", "https://…", "Short description"),
```
Then list its prerequisites in the `REQ` map just below the course list, using keys from `reqs` (for example `"my-id": ["python", "apiKey"]`, or `[]` when anyone can start). `node tools/check-i18n.js` fails if a course has no entry.

## Contact form
Visitors can report a broken link, correct information or suggest a course from the **Contact** section, or with the ⚑ button on any course card, which pre-fills the form. GitHub Pages cannot send email, so messages are delivered by [Web3Forms](https://web3forms.com) (free, 250 messages a month):

1. Open https://web3forms.com, enter the email address that should receive the messages, and confirm it.
2. Paste the access key into `web3formsKey` in `assets/js/config.js`, then commit and push.

The key is safe to publish: it can only send to your inbox, and your address never appears on the site. Until a key is set, the form says it is not configured yet and sends nothing. Spam protection: a hidden honeypot field and one message per 30 seconds per visitor.

## Languages (English · Français · Deutsch)
- The language is chosen from `?lang=fr|de|en` in the URL, otherwise the visitor's saved choice, otherwise the browser language. Visitors can switch live with the **EN / FR / DE** selector in the header.
- Share a language directly: `https://<your-site>/?lang=fr`
- Only the visitor's language is downloaded. Anything untranslated falls back to English and never breaks the page.

| What | Where |
|---|---|
| English source text (static page) | `index.html` (elements with `data-i18n="key"`) |
| English source text (app UI) | `assets/i18n/en/ui.js` |
| Translations | `assets/i18n/<lang>/ui.js`, `data.js`, `content.js`, `quiz.js` |
| Engine | `assets/js/i18n.js` |

When you add or change content, run the checker. It lists every missing translation, mismatched `{placeholder}` and stale key, and exits non-zero (CI-friendly):
```bash
node tools/check-i18n.js
```
Course descriptions are keyed by course `id`, and quiz questions by their stable `id` (`q1`…). Never renumber quiz ids, and keep translated options in the **same order** as the English ones. Course titles stay in their original language because they are the names of external resources. Courses also available in French or German are marked via the `localized` map in `data.js` and show a **FR ✓ / DE ✓** badge.

## Copyright & legal notes
- The site **only links** to external resources. No third-party videos, thumbnails, logos or course content are hosted or embedded.
- Providers are shown as colored text monograms, not logos. Brand names are used for identification only.
- All illustrations (card art, diagrams, icons) are generated with CSS/SVG/emoji. No external fonts or trackers are used, which also keeps it GDPR-friendly.
- Quiz questions and explainers are original content.
