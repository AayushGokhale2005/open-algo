# Verification record

Checked locally on November 1, 2026 (America/New_York):

- TypeScript checks for frontend and Worker.
- 48 automated tests: pure ranking/profile/evaluation, mocked provider/model contracts, and real bundled Worker routes against isolated Miniflare D1 with both migrations.
- Next.js production build and Wrangler deployment dry run.
- Synthetic, fixed-time recommendation benchmark across five strategies.
- npm audit: zero known vulnerabilities in the installed lockfile at verification time.
- Docker Compose configuration parses. Container runtime is unverified because the Docker daemon is stopped.
- Real local YouTube oEmbed import: 12 records, separate from committed source/test data. No durations, view counts, publication dates or subscriber counts were invented.
- Browser smoke passed against the actual local app/API: save, collection membership, explanation, feedback response, a slider-triggered API rerank, switching strategies, diagnostics, graph node selection, catalog-backed path generation, progress and mobile navigation.
- Screenshots at 1440px and 1672px desktop, 390px mobile, Algorithm Lab and graph. The first capture had unfinished thumbnail loads; final capture explicitly waits for decoding all images.
- Independent UI review: the graph-label readability finding was fixed; the follow-up review scored it resolved.
- Mechanical UI detector: one warning about Inter being common. Retained because the user-provided reference calls for a familiar, compact sans-serif video interface; no mechanical defect was reported.

`npm run smoke` runs the browser workflow against already running local services. With an empty catalog it checks navigation/controls; import real content first for video-specific assertions. `npm run capture` regenerates the screenshot artifacts and requires a populated catalog. Browser dependencies may need `npx playwright install chromium` on a clean machine.

Not exercised live: YouTube Data API key-based metadata (contract mocked), Workers AI remote embedding/summary inference (embedding contract mocked), HackerTube-specific upstream download/schema beyond the explicit mapped interchange adapter, deployment, Docker container startup. No live-performance or recommendation-quality superiority claim is made.


## Mixed-source expansion

Verified November 1, 2026, after the initial video-only build:

- TypeScript checks passed; 62 automated tests in six files passed, including publisher parsers, XML safety, source cooldown/coalescing, native resource filtering, stable pagination, catalog revision and immediate ranking-preview equivalence. The isolated Worker tests now apply all three D1 migrations.
- Next.js production build and Wrangler deployment dry run passed. npm reported zero known vulnerabilities after adding the public-feed parsers.
- The local catalog contains 189 real resources: 70 articles, 14 native MIT courses, 15 arXiv papers, 15 GitHub repositories and 75 videos, including three verified Khan Academy lessons. Counts describe this local verification, not committed seed content or a guaranteed upstream result.
- The browser workflow passed for the Substack article action without a player, native MIT course URLs, Khan Academy source filtering, disjoint pages, authoritative ranking synchronization and mobile overflow. Immediate keyword preview took 70 ms with the backend deliberately delayed by 900 ms.
- Fresh screenshots covered desktop home/articles/courses and mobile home/articles. All captures reported no horizontal overflow or browser runtime errors. Publisher HTML entity punctuation is decoded into plain text. The independent review’s MIT Markdown-excerpt finding was fixed with plain-text normalization before truncation and on existing-record reads; a regression test verifies the conversion.
- Public source failures are reported in Settings. The catalog is bounded to registered feeds and a 2,000-record ranking window; it does not index full Khan Academy exercises or paywalled article bodies. Live embeddings and deployment remain unverified as above.


## In-app reading and YouTube expansion

- 66 automated tests and frontend/Worker TypeScript checks passed; Next.js production build and Wrangler dry-run passed. All five migrations apply in isolated D1 tests and locally.
- Browser workflow passed after making Home video-only, adding previews for all course/article cards, and adding in-app reading from public RSS text. The reader was verified with real publisher text longer than 800 characters; the immediate ranking preview took 54 ms in this run.
- Contract tests verify article paragraph extraction and active-markup removal, reader-document persistence, exclusion of bodies from feed responses, paged YouTube search, batched video/channel requests, credential redaction and the atomic daily budget.
- At the initial contract verification, the YouTube API key was absent locally. Broad API discovery is implemented and mocked-contract-tested; live API credentials, quota and result availability remain unverified until configured. Public publisher feeds are live.


The user subsequently configured the YouTube key. After restarting local services, live discovery completed successfully across all 12 subject searches (25 results each). The deduplicated local catalog grew from 189 to 487 resources; 300 videos now have actual durations and 184 creators have public subscriber metadata. No key value was printed or committed. Live search is now verified; remote deployment remains untested.

The user-supplied logo was integrated into the header, with a browser icon. Background extraction used built-in imagegen and retained an RGBA output with alpha ranging from 0 to 255; the original file is retained separately. Header lettering uses a theme-dependent display filter so it remains legible on dark and light backgrounds.


## Frosted browsing chrome

The user requested YouTube-style glassmorphism. CSS-only chrome changes add translucent, backdrop-blurred header, sidebar, sticky content navigation, floating menus/panels and control highlights. Video cards and article reading surfaces retain their original material. Dark and light themes share explicit glass tokens; mobile uses a lower blur radius. Solid backgrounds remain the fallback when backdrop blur is unsupported, with a reduced-transparency override.

The frontend production build passed. A real-browser pass covered desktop (1440), tablet (820), mobile (390), scrolled content beneath glass, the mobile drawer, Algorithm controls/Escape and light-theme switching. All captures reported no horizontal overflow or runtime errors. Computed header blur was 24px on desktop/tablet and 18px on mobile. This is a functional/visual check, not a measured frame-rate or accessibility conformance audit.
