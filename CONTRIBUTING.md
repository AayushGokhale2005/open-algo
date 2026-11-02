# Contributing

Use Node.js 24 and the committed npm lockfile. Run `npm ci`, `npm run setup` and `npm run dev`. Check changes with `npm run typecheck`, `npm test`, `npm run benchmark` and `npm run build`. Run `npm run format` before opening a PR.

Keep test fixtures under `backend/tests`; never seed a production recommendation feed from fixtures. Source-backed metrics need actual provenance. Model and heuristic assessments must remain labeled estimates. Never add API credentials to frontend code, logs or repository files.

To add a ranking strategy, extend `strategies` in `backend/src/schema.ts`, add its score selection in `engine.ts`, and run `evaluation.ts` against the same candidate pool and fixed judgments/timestamp. Add tests that show a meaningful behavior difference and finite normalized values. To add a feature, extend `FeatureKey`, weights, feature extraction and evidence strings together. A weight without an explanation is incomplete.

For a new source, implement `VideoSourceProvider`, validate input, use fixed upstream endpoints, attach observed provenance and stable provider IDs, and persist through `upsert`. Verify idempotency and missing metadata behavior. Video playback rendering currently assumes YouTube and should be extended for other content providers.

Migrations are append-only after release. Apply and test migrations on a fresh local D1 database. Catalog records and source content are not included in the software's MIT license; verify source usage independently.
