# Architecture

The latest user requirements name the app Open Algo and move the backend to Cloudflare Workers and D1. The implementation intentionally has no Python service, PostgreSQL dependency or Redis requirement.

```mermaid
flowchart LR
  Browser[Next.js browser UI + local profile] --> API[Hono Worker / Zod validation]
  API --> Catalog[(D1 catalog + concepts + evidence)]
  API --> Engine[Provider-neutral ranking core]
  API -. explicit query only .-> AI[Optional Workers AI]
  Admin[Authenticated import CLI / Settings] --> Providers[YouTube / HN / mapped HackerTube adapters]
  Providers --> Catalog
  Cron[Scheduled handler] --> Jobs[D1 enrichment jobs + leases]
  Jobs --> AI
  Jobs --> Catalog
```

## Boundaries

- `backend/src/schema.ts`: typed provider-neutral content records, strict request/profile schemas and presets.
- `sources.ts`: bounded public RSS/Atom, native MIT course metadata, arXiv and GitHub adapters; registry of real publisher endpoints.
- `discovery.ts`: atomic D1 source leases, cooldowns, publisher status and catalog revisions.
- `providers.ts`: official source calls, stable YouTube ID parsing, provenance, metadata-only fallback and dataset mapping.
- `catalog.ts`: parameterized D1 repository, canonical mapping, batched idempotent upserts, public serialization.
- `engine.ts`: pure normalization, explicit-interest embeddings, scoring, MMR-style diversity and reproducible exploration. No network/database/YouTube imports.
- `embeddings.ts`: optional Workers AI embedding and structured metadata analysis, recoverable job leases and bounded attempts.
- `evaluation.ts`: same-candidate strategy comparison and reproducible metrics.
- `index.ts`: API validation, error boundaries, administration, local-profile transforms, graph/path orchestration and schedules.
- `frontend/src/lib/store.ts`: local interests, preferences, saves, presets, paths/progress and theme.
- `frontend/src/components/open-algo.tsx`: application shell. `videos.tsx`, `algorithm.tsx`, `profile.tsx` and `explore.tsx` own the product surfaces. Accessible Radix panels and customized shadcn-style buttons live in `components/ui`.

The catalog now includes typed videos, articles, courses, papers and repositories. The legacy `videos` table and `/api/videos` endpoint names are retained for migration compatibility; `content_kind` and provider identity determine rendering and filtering. Non-video content has a source reader/detail route, never a fake video embed.

The original product brief wanted a Python ML stack. Workers AI replaces Sentence Transformers execution in this deployment model. D1 replaces SQLAlchemy/PostgreSQL; vectors are JSON in D1 rather than pgvector. There is no pretend local semantic model: without AI the mode is keyword retrieval.

## D1 schema

Five versioned SQL migrations create normalized videos, creators, topics, video-topic links, provenance, community endorsements, concepts, concept links, video-concept links, embeddings, enrichment jobs, ingestion runs and a TTL source cache. FTS5 and catalog-update triggers are installed and tested. `recommendation_explanations` is reserved for future explicitly opted-in experiment snapshots; normal personalized requests do not persist explanations or profiles.

Unique `(provider, external_id)` and stable IDs deduplicate content. Unique community source URLs prevent duplicate evidence. Upserts use D1 batches so partial per-record mutation rolls back. Imported source records use verified provider metadata; arbitrary client features and scores are rejected. Topic IDs are normalized, while content records expose display names. Editorial concept relationships have their own provenance and confidence, distinct from source-backed video facts.

## Ranking pipeline

The bounded initial candidate pool is the most recently refreshed 2,000 records. The pipeline scores semantic similarity (when an embedding is available), topic overlap, source evidence, metadata completeness, estimated depth suitability, creator size, publication date, duration, novelty and explicit feedback. Candidate generation in this initial release scans a shared catalog pool rather than six independently indexed retrieval services. Topic and query filters reduce that pool, and stable IDs deduplicate it.

Positive saves/feedback form an on-demand mean interest embedding. The interest embedding never leaves the Worker and is derived from catalog vectors, not a third-party user-history request. Inactive personalization ignores topics, feedback and saved signals. Difficulty feedback updates the portable preference. Negative feedback and known/later signals reduce candidate scores.

Feature values and weights are normalized. The reported weighted score is the sum of contributions; a separately reported diversity penalty affects the selection order. Baselines use their named feature instead of pretending to use the hybrid sum. Explanations identify this distinction. The metadata completeness heuristic is deliberately transparent and should be replaced by experimentally supported quality features when suitable labels exist.

The diversity selector penalizes topic similarity and repeated creators. Exploration assigns reproducible positions to unfamiliar subjects, up to `floor(result_count × exploration × 0.5)`, subject to available unfamiliar candidates. Tie breaks use stable IDs. Clock-dependent features accept an injected timestamp in experiments.

## Background work and quotas

Imports are authenticated and bounded. All source requests have a 10-second timeout, a 2 MB body cap and at most three attempts, retrying temporary failures only. The D1 source cache lasts one hour. Keys redact API credentials. Public POST routes share an approximate per-endpoint, per-region rate budget; this is budget protection, not user-level fairness or a strict YouTube quota ledger. Operator batch sizes must still respect upstream quotas.

Cron processes up to eight enrichment jobs and five stale video refreshes per run. A D1 conditional update acquires the job lease; attempts cap at three. A crashed running job becomes eligible after ten minutes. Disabling AI leaves jobs pending and does not masquerade as successful enrichment. Public metadata is sent for enrichment; the user's profile is not. AI summary validation failure fails that job attempt and does not accept unstructured or invented metrics.

A metadata refresh begins after 27 days. Remaining stale YouTube records are removed after 29 days, before the 30-day expiry, along with linked video data and orphan creator metadata. Larger installations should increase schedule frequency to refresh the full catalog before expiry. There are no personal user records to delete on the server.

## Learning graph and paths

A small editorial taxonomy is shipped, not a claim of AI-discovered facts. Video associations come from explicitly labeled keyword heuristics. Path generation retrieves actual content for the goal, topologically estimates prerequisite depth with cycle protection and sorts by that depth and estimated difficulty. Coverage can be partial or empty. It does not claim to generate a comprehensive expert-reviewed curriculum. Users can reorder paths and track progress locally.

## Scaling and extension work

The 2,000-record cap is an explicit MVP boundary: sufficiently old records may not be retrieved. The FTS index is maintained but the initial ranker uses its portable token-overlap implementation to keep experiments and runtime aligned. To support larger collections, introduce a candidate-repository interface combining FTS, a vector index, community evidence, related creators and curated collections, then deduplicate and pass the merged pool into the existing pure engine. Cloudflare Vectorize is a natural optional vector index, not a required graph database.

Additional providers implement `VideoSourceProvider` and emit generic `Content` records. Papers, repositories, courses and publisher articles now use the same core. Podcasts remain a supported content kind without a bundled podcast source. Adjust provider-specific UI rendering (video playback currently uses YouTube, while other types use publisher links), relevance features and migrations as needed. `ExplorationPolicy` defines the boundary for future bandit experiments; no online bandit training is implemented prematurely.

Current local-first storage does not provide synchronization, arbitrary user-authored concept graphs or a general LLM curriculum planner. Add these behind explicit data-sharing choices. They are not silently implied by the working core.

## Live UI and automatic discovery

The source registry contains public feed/API endpoints, never canned recommendation rows. A conditional D1 upsert leases each source; concurrent requests coalesce, successful refreshes cool down for an hour, and failures back off five minutes. Each response schedules at most three source jobs with `waitUntil`. Source records are persisted idempotently with public provenance. XML entity declarations are rejected, redirects are not followed, and responses are capped at 2 MB. Workers-compatible manual redirect handling is covered by a regression test.

Catalog mutation triggers increment `catalog_state.revision`. Browser health polling invalidates recommendation queries when the revision changes. Backend kind/provider/section filters run before ranking; page offsets slice a stable MMR prefix. Exploration positions depend on the configured rate rather than page length, preventing duplicate page boundaries on a fixed candidate set.

The frontend keeps the previous feed during pending requests and runs an immediate keyword-only preview over visible candidates. A semantic fingerprint compares actual ranking inputs rather than JSON property order or saved-collection presentation state. Abort signals cancel stale fetches; serialized feedback mutations avoid overwriting concurrent profile updates. The Worker still recomputes every authoritative score and never trusts client preview scores. Public search still searches the ingested catalog, not the entire internet.


Home sends an explicit video-kind filter. Article/course cards have publisher-image or text previews and expandable overviews. The article detail response adds a separate `reading` document from `article_documents`; feed records never include article bodies. Public RSS HTML is reduced to escaped text paragraphs, with a 100,000-character cap and disclosure rather than an assertion of completeness.

`youtube-discovery.ts` adds API-key-gated searches across twelve educational subjects. D1 leases coalesce source work; `youtube_search_budget` atomically caps attempts at 60 per UTC day, and `youtube_search_pages` stores continuation tokens for up to ten pages per source. Search sources cool down six hours after success or failure, with no invisible search retry. Rich video/channel metadata is requested in batches. Without a key these sources are skipped and the ordinary registered feeds remain active.
