# YouTube recommendation investigation

Investigated November 1, 2026 (America/New_York). This is an audit and implementation proposal; no ranking or ingestion code was changed.

## Finding

The API connection works. The largest immediate problem is candidate relevance and ranking, followed by catalog coverage. Increasing the number of broad searches alone would amplify existing mismatches.

The live local catalog contains 487 resources, including 373 videos: 331 labeled YouTube, 39 MIT OCW and 3 Khan Academy. Duration is available for 300 records; public subscriber metadata exists for 184 creators. Semantic embeddings are disabled and community-evidence count is zero.

## Reproduced observations

Three requests were sent to the running Worker, each requesting 24 videos under default controls/strategy. These are diagnostics, not a labeled relevance benchmark.

| Request | Observed behavior |
|---|---|
| Home, no explicit interests | 24 different creators, but 18/24 videos have no topics. |
| Explicit Machine Learning and Neural Networks interests | A short promotional Andrew Ng clip appears second; a humanities video appears third and is classified as Machine Learning. |
| Search: backpropagation neural networks | 28 candidates pass the keyword filter. A humanities video ranks second and a general neurons video third. |

Relevant code: `backend/src/engine.ts`, `providers.ts`, `youtube-discovery.ts`, `discovery.ts`, `catalog.ts`, `embeddings.ts`, and `index.ts`.

## Why this happens

1. Search relevance is only one term in a weighted sum. Any positive lexical overlap admits a candidate; preferred length, age, channel size and other terms can then outrank an actual answer to the query. Whole descriptions include incidental or promotional terms. Retrieval needs a meaningful relevance gate before preference ranking.
2. Topic classification uses regular expressions over titles and descriptions. Biology, astronomy and literature are discovery subjects but have no corresponding taxonomy rules. Source subject labels are not persisted as separate discovery context. Existing regexes can also pick up unrelated words in descriptions. A search-source label is evidence of how an item was found, not proof of what it teaches.
3. Diversity penalizes overlapping topic labels, but unclassified videos with different creators get no topic penalty. This can reward missing metadata. Novelty similarly treats absence of known labels as being outside the user's interests.
4. The creator feature rewards smaller subscriber counts. It is applied continuously rather than as an optional, relevance-qualified discovery allocation. Small channel size is not evidence of teaching quality.
5. The catalog comes from twelve fixed queries, 25 results per query per refresh, plus short channel RSS feeds. There is no upload-library or course-playlist ingestion. User searches rerank the existing catalog; they do not fetch new YouTube candidates for that query.
6. The scheduler claims three eligible sources per invocation in a fixed order. There is no oldest-served policy or round-robin cursor. The six-hour cron and six-hour search cooldown can repeatedly favor early sources; visits currently help advance the others. Scheduled discovery needs explicit fairness.
7. Every request loads the 2,000 most recently refreshed records. Once the catalog exceeds this window, an older relevant lecture can disappear from candidate generation even if its record remains in D1. Existing FTS should select candidates by query rather than refresh order.
8. No independent relevance labels currently establish that a new configuration is better. Existing synthetic benchmarks cannot establish real educational recommendation quality.

## What the official API can add

| Capability | Application |
|---|---|
| Channel uploads | Resolve `channels.list(part=contentDetails)` to an uploads playlist, then page through `playlistItems.list`. This follows a complete public library rather than the latest RSS entries. |
| Public playlists | Import selected course playlists with their membership and ordering. Store playlist position as publisher-provided sequence, not an inferred prerequisite. |
| More efficient search pages | `search.list` supports up to 50 results per call. Increasing our 25-result batch requires lifting the provider's current 25-ID limit as well. |
| Search variants | Use query-specific retrieval, relevance/date ordering, publication windows, language/region choices and duration filters to build different candidate pools. |
| Richer native fields | Preserve supplied tags, category ID, audio language, caption availability, embeddability and region restrictions. Our current schema drops many of these even though snippet/contentDetails/status are requested. |
| Optional subscriptions | A future OAuth connection can import the consenting user's subscriptions. It is optional; manually following channel URLs avoids requiring Google sign-in. |

Channel uploads workflow: [official implementation guide](https://developers.google.com/youtube/data/guides/implementation/videos). Playlist pages accept up to 50 entries and cost one unit: [playlistItems.list](https://developers.google.com/youtube/data/reference/rest/v3/playlistItems/list). Search parameters and pagination: [search.list](https://developers.google.com/youtube/data/reference/rest/v3/search/list). Native metadata fields: [video resource](https://developers.google.com/youtube/data/reference/rest/v3/videos). Authorized subscriptions: [subscriptions.list](https://developers.google.com/youtube/data/reference/rest/v3/subscriptions/list).

## Recommended implementation order

### 1. Repair relevance before expanding traffic

Use separate candidate retrieval and preference reranking. For an explicit query, combine title-weighted lexical/FTS retrieval with phrase matching and require sufficient relevance. Apply duration, recency, diversity and creator exploration only within that pool. Reserve broad exploration for Home or an explicitly selected discovery mode, so it does not displace direct answers to specific searches.

Missing topic labels must remain unknown rather than receiving an exploration advantage. Add user-followed and editorially selected channels as explicit preferences, and make small-creator discovery optional. Keep independent annotations clearly separate from YouTube-provided fields. Review the policy constraint below before introducing inferred categories or scores.

### 2. Add channel libraries and course playlists

Start with a proposed editorial set of 30–50 channels and selected university/course playlists, balanced across the user's broad educational interests. Preserve upload source and playlist provenance. Deduplicate by video ID; track continuation tokens in D1. Rotate fairly by least-recently-served source. Backfill in bounded jobs, then refresh recent uploads separately from historical backfill.

This is a proposed starting size, not a claim that those channels have already been selected or imported.

### 3. Add demand-driven search

Show existing results immediately. When a query has weak coverage, enqueue one normalized, cached upstream search, hydrate native metadata, and update the candidate set. Coalesce identical requests, reserve quota atomically and impose a per-user limit as well as the shared budget. Do not spend a search request on every slider movement or keystroke. Maintain distinct relevance and fresh-upload pools.

### 4. Make personalization specific and explainable

Support explicit followed channels, learning goals, preferred length, known items and separate saved/positive/negative preferences. Show concrete reasons such as a followed channel, selected query or course sequence. Keep learning progress in Open Algo. Avoid treating a click as learning success. Optional semantic retrieval is a later experiment, subject to API data-use review and separate Workers AI configuration; a YouTube key alone does not enable it.

### 5. Establish a real acceptance set

Create 30–50 representative queries and a few explicit learner profiles. Manually label the top results for relevance and useful learning fit. Compare the current baseline with the proposed retrieval pipeline using Precision@10 and NDCG@10, plus creator repetition and subject coverage. Track near-duplicate lessons and suppression of known/irrelevant items. Keep this app evaluation separate from claims about YouTube creator quality.

## Quota and platform limits

Google currently documents a default 100 search calls/day, with 10,000 daily units shared by other endpoints; actual project allocation must be checked in Cloud Console. Open Algo's own 60-search UTC-day cap remains a separate limit. A four-pool tour of twelve subjects would reserve 48 searches; at 50 results each that is at most 2,400 result slots, not 2,400 unique or guaranteed returned videos. Search responses can contain fewer items. Channel-library updates can use the non-search quota. [Quota guide](https://developers.google.com/youtube/data/getting-started)

Do not plan around an endpoint that returns a user's personalized YouTube Home feed. Home activity is unavailable through the API, and `relatedToVideoId` was removed. Open Algo must build its own retrieval and personalization. [Activities API](https://developers.google.com/youtube/data/reference/rest/v3/activities/list), [related-video deprecation](https://developers.google.com/youtube/v3/revision_history)

An API key does not unlock arbitrary video transcripts. Caption download requires authorization and permission to edit the video. Use creator-supplied/licensed transcripts or publisher course text where available, and preserve provenance. [Caption download](https://developers.google.com/youtube/data/reference/rest/v3/captions/download)

YouTube's current guidance restricts inferred content categories and custom derived metrics; additional permissions for some analytics use cases require explicit acceptance. Existing keyword topic/difficulty estimates and any proposed AI enrichment need a policy review rather than assuming an estimate label grants permission. Keep independently supplied user/editorial data distinct. This is an integration constraint, not a determination that this product qualifies for an amendment. [Developer policy guide](https://developers.google.com/youtube/terms/developer-policies-guide), [additional derived-data terms](https://developers.google.com/youtube/terms/derived-metrics-policy)

## What is needed from the user

The current YouTube key is sufficient for public channel libraries, public course playlists and better query retrieval. No additional key is needed for that phase. A short selection of favorite channels/playlists would improve editorial seeding but is optional given the agreed broad educational mix. Google OAuth is needed only if subscription import is added; semantic Workers AI setup is a separate optional decision.
