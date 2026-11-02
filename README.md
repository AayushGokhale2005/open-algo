# Open Algo

Your curiosity. Your algorithm.

Open Algo is an account-free learning discovery app for videos, articles, courses, research papers and repositories, with transparent recommendations. Adjust seven algorithm controls, inspect feature contributions, save resources, give explicit feedback, explore concepts, and build learning paths. The dark browsing interface follows the supplied design reference. The header uses the user-supplied Open Algo red mark and wordmark with a transparent background; lettering adapts to the active theme.

**Stack:** Next.js App Router, React, TypeScript, Tailwind, customized shadcn-style Radix components, Lucide, TanStack Query, Zustand and React Flow. The backend is a Cloudflare Worker using Hono, Zod, D1 and optional Workers AI. The user's Workers/D1 instruction supersedes the original Python/PostgreSQL stack.

## Run locally

Requires Node.js 24 and npm. No Cloudflare account, API credentials, Python, Postgres or Redis is required for local keyword discovery.

```sh
npm ci
npm run setup
npm run dev
```

Open [localhost:3000](http://localhost:3000). The Worker runs at [localhost:8787](http://localhost:8787); interactive API documentation is at [localhost:8787/api/docs](http://localhost:8787/api/docs).

Setup creates a random admin token in `backend/.dev.vars`, a public API origin in `frontend/.env.local`, and applies local D1 migrations. Secrets and local D1 state are gitignored. The clean repository ships no canned recommendations. With `DISCOVERY_ENABLED="true"` (the default), visiting discovery starts bounded background imports from registered public publishers; the catalog fills automatically. Synthetic test fixtures never enter it.

## Multiple sources and content sections

Home recommends **videos only**. The navigation separates **Videos, Articles, Courses, Papers and Repositories**, with a publisher filter and finite 24-item pages. Every course and article has a preview: publisher imagery when available, otherwise a text cover from the actual description, plus an expandable overview. Articles open in an in-app reader; courses, papers and repositories have detail pages with publisher actions. They are never rendered as YouTube players.

| Source | What is actually ingested |
|---|---|
| Khan Academy | Public official video-feed metadata when available, verified official-channel video imports, and public Khan Academy Blog RSS excerpts |
| MIT OpenCourseWare | Native course metadata discovered through MIT's public sitemap and per-course `data.json`, plus the official lecture-video feed |
| Substack | Public RSS text from One Useful Thing, Interconnects, Construction Physics and Experimental History, readable inside Open Algo; subscription-only content stays with the publisher |
| arXiv | Paper titles, authors, abstract excerpts and publication dates through its public Atom API |
| GitHub | Public repository metadata through the official search API |
| YouTube | Official public channel feeds, verified oEmbed/Data API imports, and 12 broad educational API searches when configured |

These are real source adapters, not a claim to index the entire web or mirror complete Khan Academy exercises. The source registry lives in `backend/src/sources.ts`. Add supported public publishers there and test their metadata contract. Public RSS article text is stored separately in D1 and returned only on detail requests, with paragraphs preserved and active markup removed. The reader discloses that a publisher may provide an excerpt. Text is capped at 100,000 characters with a visible truncation notice. Private/paid article bodies and restricted site pages are not fetched.

Background discovery claims at most three eligible sources per request using atomic D1 leases. Successful publishers have a one-hour cooldown; unavailable publishers retry after five minutes. An individual source failure does not erase the catalog or substitute fake results. Settings shows source status. Set `DISCOVERY_ENABLED` to `"false"` to use a manually managed catalog instead. Source availability can vary; some YouTube feeds intermittently return 404.

## Live recommendations and fresh content

Preference changes use the same pure ranking engine to immediately preview the currently visible keyword candidates. A debounced, abortable Worker request then replaces that preview with the authoritative result across the whole candidate catalog. Semantic ranking remains server-authoritative. The feed stays visible during updates rather than flashing a loading grid. A baseline switches to Hybrid + diversity when the user adjusts a control or selects a preset, so those actions actually apply the weighted controls.

Catalog revisions invalidate the feed when background imports finish. The browser checks every 1.5 seconds while ingestion is running and every 15 seconds otherwise, and resets pagination when the catalog changes. Newly imported content therefore appears without a manual page reload. Article/type/source filters and pagination execute on the backend.

Controls explain missing signals: no verified duration or channel size means neutral values, not invented data. Novelty/exploration need explicit interests. Saving content also provides topic-overlap relevance even without an embedding model. Merely opening content is never interpreted as positive feedback.

## Broader YouTube discovery

To discover new videos across channels, create a Google Cloud project, enable **YouTube Data API v3**, create an API key restricted to that API, and set `YOUTUBE_API_KEY=...` in `backend/.dev.vars`. Restart the backend. For production, use `npx wrangler secret put YOUTUBE_API_KEY` in `backend`. Keep keys out of frontend variables and version control. Public metadata discovery does not need OAuth sign-in.

With a key, discovery searches 12 subject areas: computer science, AI, mathematics, physics, engineering, economics, philosophy, history, biology, astronomy, literature and systems programming. Each search returns at most 25 videos. D1 stores the next-page token, advances through up to ten pages, then cycles to the beginning. Video and channel details are fetched in batches, so one populated search batch normally needs one search plus two metadata requests. Results are deduplicated by stable video ID and feed the normal recommendation engine; search rank is not a quality endorsement.

Search sources have six-hour cooldowns after success or failure, an atomic shared cap of 60 search attempts per UTC day, and the existing three-source per-request lease limit. Searches are not retried invisibly. Ordinary public feeds continue without a key. Settings shows whether the API key is configured; this is presence detection, not an API credential validation claim. Google project quotas are separate: check [YouTube API quota documentation](https://developers.google.com/youtube/v3/getting-started#quota) and your Cloud Console allocation.

## Optional manual imports

With the development services running, import URLs or 11-character video IDs:

```sh
npm run import -- youtube YOUR_YOUTUBE_URL ANOTHER_YOUTUBE_URL
npm run import -- hackernews
```

Alternatively, go to **Settings → Your catalog**, select a source and enter the admin token from your local `.dev.vars`. Tokens are used in memory and never saved in the portable interest profile. Imports are limited to 25 URLs per request. Large catalogs should be split into batches.

Manual YouTube imports use the official YouTube oEmbed endpoint when no Data API key is configured. oEmbed supplies real titles, creators and thumbnails; duration, publication date, description and subscriber counts remain unknown. Public channel feeds additionally supply actual descriptions and publication dates when available. Unknown fields are not invented. Limited metadata can make some filters empty. With `YOUTUBE_API_KEY` in `backend/.dev.vars`, the adapter calls YouTube Data API v3 videos and channels endpoints to retrieve richer metadata, including channel size when public. Reimport to refresh existing records. Imports are idempotent.

Hacker News imports examine up to 100 public top-story records through the official Firebase API, extract YouTube links and fetch their actual metadata. Submission links and observed points are preserved as evidence. A submission is not a guarantee of quality, and this import may find zero videos. It does not scrape comments or restricted content.

### HackerTube datasets

No HackerTube dataset or license was supplied, so none is bundled or automatically downloaded. Obtain a publicly released dataset, verify that your intended use is licensed, map its video links to this explicit interchange format, then import:

```json
{
  "sourceUrl": "https://publisher.example/dataset",
  "license": "The actual license or permission applicable to your dataset",
  "records": [{ "url": "https://www.youtube.com/watch?v=VIDEO_ID_HERE" }]
}
```

```sh
npm run import -- hackertube /absolute/path/mapped-dataset.json
```

For mapped HackerTube imports, titles, thumbnails, durations and channel metadata are fetched from YouTube rather than trusting scores or endorsement claims in the dataset. The original dataset URL and declared license become provenance. The importer is a mapped-dataset adapter, not a claim that an unspecified upstream format has been integrated.

## Recommendation controls

The engine accepts provider-neutral content records. Its features are normalized to `[0, 1]` and combined with normalized positive weights derived from the controls. It supports topic-only, semantic-only, community-only, weighted hybrid and hybrid-with-diversity strategies. Each recommendation contains feature values, weights, contributions, evidence, uncertainty and a diversity penalty.

The seven controls adjust depth compatibility, novelty, community evidence, recency, duration, exploration and creator discovery. Presets include Balanced, Deep Learning, Hidden Gems, Academic Mode, Surprise Me and Evergreen Classics. Creator discovery only uses real subscriber metadata; otherwise it is neutral. Metadata completeness is a transparent informational-quality proxy, **not** an objective quality score. Difficulty and classification are explicitly labeled estimates.

MMR-style reranking penalizes repeated topics and creators. Deterministic exploration reserves up to half the feed for subjects outside explicit interests, scaled by the exploration control and constrained by available candidates. The same inputs and timestamp reproduce the same output. There is no click-based reinforcement, infinite scroll or engagement optimization.

**Finite MVP scaling boundary:** ranking scans at most 2,000 recently refreshed catalog records, with embeddings stored as model-versioned JSON in D1. This is suitable for a small self-hosted catalog, not a claim of internet-scale retrieval. See [architecture](docs/architecture.md) for extending candidate generation and vector indexing.

## Semantic search and AI analysis

The default mode is keyword search. It is visibly labeled in Settings; no hash vector is presented as a semantic embedding.

For real semantic search:

1. Authenticate with Cloudflare: `npx wrangler login` inside `backend`.
2. Replace the placeholder D1 ID in both Wrangler config files with your database ID.
3. Start the optional AI configuration: `npm run dev:semantic -w backend` (stop the default API process first).
4. Run the enrichment endpoint with your admin token: `npm run enrich` from the root.

`wrangler.semantic.jsonc` binds Workers AI and enables the `@cf/baai/bge-small-en-v1.5` sentence embedding model. Catalog vectors and query vectors use the same model. Queries fall back to keyword retrieval if inference fails; responses report `semantic`, `keyword` or `keyword-fallback`. Saved content can form an on-demand interest embedding. **Only the public resource metadata and the user's explicit search query are sent to Workers AI. Profiles and viewing history are not sent to an AI model.**

Set `AI_SUMMARIES_ENABLED` to `"true"` in the semantic config to enable optional metadata-based summaries and estimated difficulty/prerequisites with `@cf/meta/llama-3.1-8b-instruct`. Summaries are marked as estimates and do not claim to analyze a transcript or watch a video. Invalid model output is rejected and the bounded job retried. AI is optional and remote; it requires a Cloudflare account and can incur usage charges. Live inference was not exercised without credentials; binding adapters and mocked semantic behavior are tested.

A transcript-provider interface deliberately returns unavailable by default. There is no restricted transcript scraping, video downloading, rehosting, or third-party hosted LLM integration. Ollama is not included in this Workers-based implementation.

## Local interests, saves and paths

Zustand persists interests, explicit feedback, saved resource IDs, presets, learning paths and progress in this browser. Settings supports JSON profile import/export, disabling personalization, clearing feedback, and deleting all local application data. Import uses the same strict schema as API requests. Create named collections from Saved, then add resources through the card action menu. Optional cross-device synchronization remains a future extension.

Ranking and feedback requests send the supplied profile to **your Worker** for computation. It is not written to D1 or logged. Feedback changes topic preferences and difficulty, and directly adjusts the content's score. Opening a resource is never treated as positive feedback. The API's profile endpoint validates portable state, rather than creating a server-side user record. Profile JSON exports interests and saved IDs; learning paths and algorithm presets remain separate local app state.

Learning paths use available catalog videos and editorial concept relationships, order by suggested prerequisites and estimated difficulty, and explain each selection. They can be reordered, saved and marked complete. Empty coverage produces an honest empty result. This is a deterministic catalog-based planner, not an LLM curriculum with verified completeness. Graph links include provenance and confidence; suggested prerequisites are not universal educational facts.

## Tests and evaluation

```sh
npm run typecheck
npm test
npm run benchmark
npm run build
npm run smoke:discovery  # with local services running and source data imported
```

Backend tests cover normalization, weights, semantic retrieval, missing metadata, deduplication, diversity, exploration, deterministic ranking, feedback, portable profiles, provenance and source validation, plus mixed-source filtering, pagination, catalog revisions, source-refresh coalescing/cooldowns, XML safety and live-preview equivalence. Integration tests bundle the actual Worker and execute it against isolated Miniflare D1 with the real migrations. External providers are mocked. Fixtures live only under `backend/tests`; production code never imports them.

The benchmark explicitly uses **synthetic fixtures**, fixed timestamps and relevance labels. It reports Precision@K, NDCG@K, per-list catalog coverage, intra-list diversity, creator diversity and novelty for five strategies. The Algorithm Lab diagnostics use the same real candidate set and available explicit positive feedback. Missing judgments display as unavailable; this is not a controlled evaluation against YouTube. Coverage in this MVP is per list, not aggregate coverage across a population. No objective superiority is claimed.

## Docker Compose

Run `node scripts/setup.mjs` once to create local secrets, then:

```sh
docker compose up --build
```

Compose runs the Worker/D1 emulator and a production Next.js build, with persistent D1 storage in a named volume. It does not emulate Workers AI or require PostgreSQL/Redis. Use Settings to import records, or run the import CLI against port 8787. Your host-local Wrangler database and Docker's named volume are separate catalogs. The public API URL is a browser URL, not `http://api:8787`; configure `NEXT_PUBLIC_API_URL` at build time for other hosts.

Docker configuration was statically validated in this environment. Container startup could not be tested because the Docker daemon was not running.

## Deploy

Nothing is automatically deployed. Create and configure your own Cloudflare resources:

```sh
cd backend
npx wrangler login
npx wrangler d1 create open-algo
# Replace database_id in wrangler.jsonc (and semantic config if used).
# Set CORS_ORIGIN to your HTTPS frontend origin.
npx wrangler secret put ADMIN_TOKEN
npx wrangler secret put YOUTUBE_API_KEY  # optional
npx wrangler d1 migrations apply open-algo --remote
npx wrangler deploy --dry-run
npx wrangler deploy
```

For semantic deployments use `--config wrangler.semantic.jsonc` on the migration/deploy commands. `npm run types -w backend` regenerates bindings from the default config; runtime extension types describe the optional AI binding. The root config's placeholder D1 ID is for local development only.

Deploy the Next.js standalone frontend to a Node-capable host. Set `NEXT_PUBLIC_API_URL` to your deployed Worker origin **before building**, and configure the Worker's `CORS_ORIGIN` to exactly the frontend's origin. The frontend currently targets a Node host; it is not yet adapted with OpenNext for deployment as a second Cloudflare Worker. Production uses Cloudflare's managed D1, scheduled handler and native rate-limiting binding, with no long-running backend server.

The scheduled handler runs every six hours. It processes up to eight embedding jobs per run, retries each at most three times with a recoverable D1 lease, refreshes up to five stale YouTube records and purges remaining stale YouTube metadata after 29 days, before the 30-day expiry. Set `HN_INGEST_ENABLED` to `"true"` for scheduled public-HN imports. Adjust cadence and batch sizes for your catalog and quotas. Trigger local schedules through Wrangler's reported `/cdn-cgi/local/scheduled` development endpoint; local cron does not run automatically.

## Security and data usage

Catalog mutation and enrichment require a secret Bearer token; read/discovery APIs are public. Request bodies are capped at 256 KB, queries at 500 characters and feed requests at 60 results. SQL uses bound parameters and batched upserts. Native per-route rate limiting protects POST endpoints with an approximate regional shared budget of 120 requests/minute; it is not a strict global quota. Imports use fixed official upstream endpoints, bounded retries, response size/time limits and a one-hour D1 cache. Secrets never enter frontend code or logs.

External content is rendered as text. Links accept only HTTP(S); video imports accept only approved YouTube hostnames/IDs. The official privacy-enhanced YouTube player loads only after user action, with a direct YouTube fallback. Thumbnails connect to YouTube image servers when browsing. YouTube data remains subject to [YouTube Terms](https://www.youtube.com/t/terms), [API policies](https://developers.google.com/youtube/terms/developer-policies), and [Google Privacy Policy](https://policies.google.com/privacy). Source content is not covered by this repository's MIT software license.

See [architecture](docs/architecture.md), [API](docs/api.md) and [contributing](CONTRIBUTING.md) for extension points and current limits.
