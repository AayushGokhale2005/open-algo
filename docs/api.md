# API

Interactive documentation: `/api/docs`. Generated OpenAPI 3.1 schemas: `/api/openapi.json`. The Zod request schemas are the source of truth. Unknown fields are rejected. Responses contain no private server-side credentials and never serialize raw embedding vectors.

| Method | Route | Behavior |
|---|---|---|
| GET | `/api/health` | D1 health, real catalog size, embeddings configuration |
| GET | `/api/discover` | Default finite video-only discovery feed |
| GET | `/api/sources` | Registered publishers, kinds, counts, key-presence status and source refresh status |
| POST | `/api/discovery/refresh` | Schedule up to three eligible publishers; cooldown prevents repeated fetches |
| GET | `/api/topics` | Real catalog counts by topic |
| GET | `/api/presets` | Algorithm preset controls |
| POST | `/api/recommendations` | Weighted ranking with feature contributions |
| POST | `/api/search` | Keyword or configured semantic retrieval |
| POST | `/api/saved` | Saved IDs resolved independently of the recommendation feed |
| GET | `/api/videos/:id` | Typed resource metadata and related content (compatibility route) |
| POST | `/api/explanations/:id` | Recompute a grounded explanation for the supplied profile/controls |
| POST | `/api/feedback` | Return updated local profile; no persistence |
| POST | `/api/profile/validate` | Validate portable profile import; no persistence |
| GET | `/api/graph` | Editorial concepts and relationships with provenance/confidence |
| GET | `/api/graph/:id` | Concept, relationships and associated videos |
| POST | `/api/paths` | Suggested catalog-backed learning sequence |
| POST | `/api/evaluate` | Compare five strategies using one candidate set |
| POST | `/api/admin/ingest` | Authenticated bounded import |
| POST | `/api/admin/enrich` | Authenticated processing of up to eight pending jobs |
| GET | `/api/admin/runs` | Authenticated recent import status/errors |

A recommendation request:

```json
{
  "query": "neural networks",
  "limit": 24,
  "strategy": "diverse",
  "controls": { "depth": 0.8, "exploration": 0.3 },
  "profile": { "version": 1, "topics": { "Machine Learning": 0.9 } }
}
```

Omitted schema fields get neutral defaults. Controls range from 0 to 1. Feed `limit` ranges from 1 to 60. Search is a POST so personal preferences do not appear in URL logs. The UI's explicit query string remains visible in browser navigation; queries are not hidden from the user's own browser history.

A feedback request:

```json
{
  "profile": { "version": 1 },
  "feedback": { "id": "youtube:VALID_ID_HERE", "kind": "more" }
}
```

Kinds: `more`, `less`, `too-basic`, `too-advanced`, `known`, `irrelevant`, `later`, `discovery`. No watch event is accepted as positive feedback.

Admin operations require `Authorization: Bearer YOUR_ADMIN_TOKEN`. YouTube imports accept `{ "source": "youtube", "urls": [...] }`; HN imports accept `{ "source": "hackernews", "limit": 50 }`. HackerTube accepts the mapped, license-declared dataset described in the README. Source metadata is fetched server-side. The administrator cannot submit arbitrary scores or claim endorsements through this API.

Error bodies are `{ "error": "..." }`, with field issues on schema failures. Statuses include 400 for malformed JSON, 401 for missing/incorrect admin tokens, 404 for missing resources, 413 for oversized bodies, 422 for validation errors, 429 for endpoint rate limits, 502/503 for upstream failures and 500 for safe internal errors. Log events avoid secrets and profile/request bodies.

Recommendation/search requests also accept `kind` (`video`, `article`, `course`, `paper`, `repository`, `podcast`), `providers` (an array of registered provider IDs), `collection` (`all`, `hidden-gems`, `deep-dives`, `new`, `community`) and `offset` (0–2000). Responses retain the compatibility field `videos`, whose rows now carry typed content of any supported kind, plus `total`, `offset`, `hasMore`, `catalogRevision`, discovery status and the normalized applied request. Health reports catalog revision, source/kind counts and available ranking-signal counts. Local preview scores are never accepted as API inputs.

Article detail responses include `reading: { text, truncated } | null` alongside the compatibility `video` field. Reading text comes only from the publisher’s public RSS content/description; it is not guaranteed to be the complete article. Article bodies are excluded from recommendation responses. `/api/sources` reports `youtubeReady` as a boolean without exposing credentials; configured search sources run automatically under shared leases, cooldowns and a daily budget.
