import { beforeAll, afterAll, describe, it, expect } from 'vitest';
import { Miniflare } from 'miniflare';
import { build } from 'esbuild';
import { readFileSync } from 'node:fs';
let mf: Miniflare;
beforeAll(async () => {
  const result = await build({
    entryPoints: ['src/index.ts'],
    bundle: true,
    format: 'esm',
    platform: 'browser',
    write: false,
    target: 'es2022',
  });
  mf = new Miniflare({
    workers: [
      {
        config: {
          name: 'open-algo-test',
          compatibilityDate: '2026-11-01',
          manifest: {
            mainModule: 'index.js',
            modules: { 'index.js': { type: 'esm', contents: result.outputFiles[0].text } },
          },
          env: {
            DB: { type: 'd1', id: 'test-catalog' },
            CORS_ORIGIN: { type: 'json', value: 'http://localhost:3000' },
            EMBEDDINGS_ENABLED: { type: 'json', value: 'false' },
            HN_INGEST_ENABLED: { type: 'json', value: 'false' },
            ADMIN_TOKEN: { type: 'json', value: 'test-secret' },
          },
        },
      },
    ],
  });
  const db = await mf.getD1Database('DB');
  for (const file of [
    '0001_catalog.sql',
    '0002_concepts.sql',
    '0003_discovery.sql',
    '0004_article_documents.sql',
    '0005_youtube_discovery.sql',
  ]) {
    const text = readFileSync(`migrations/${file}`, 'utf8').replace(/^--.*$/gm, '');
    // Keep triggers intact and submit one complete SQL statement per exec line.
    const statements: string[] = [];
    let buffer = '',
      quoted = false;
    for (let i = 0; i < text.length; i++) {
      const char = text[i];
      buffer += char;
      if (char === "'") {
        if (quoted && text[i + 1] === "'") {
          buffer += text[++i];
          continue;
        }
        quoted = !quoted;
      }
      if (
        char === ';' &&
        !quoted &&
        (!/^\s*CREATE TRIGGER/i.test(buffer) || /END;\s*$/i.test(buffer))
      ) {
        statements.push(buffer);
        buffer = '';
      }
    }

    for (const sql of statements) await db.exec(sql.replace(/\n/g, ' '));
  }
  await db
    .prepare('INSERT INTO creators VALUES(?,?,?,?,?)')
    .bind('test-channel', 'test', 'Integration creator', null, '2026-11-01')
    .run();
  await db
    .prepare(
      'INSERT INTO videos(id,provider,external_id,url,title,description,creator_id,fetched_at) VALUES(?,?,?,?,?,?,?,?)',
    )
    .bind(
      'test:real-db',
      'test',
      'real-db',
      'https://example.org/video',
      'Introduction to mathematics',
      'A test-only database row.',
      'test-channel',
      '2026-11-01',
    )
    .run();
  await db
    .prepare('INSERT INTO video_topics VALUES(?,?)')
    .bind('test:real-db', 'mathematics')
    .run();
}, 30000);
afterAll(async () => {
  await mf?.dispose();
});
function post(path: string, body: unknown, token?: string) {
  return mf.dispatchFetch(`http://localhost/api${path}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body),
  });
}
describe('Worker API with actual emulated D1', () => {
  it('checks migrations, catalog and FTS trigger', async () => {
    const res = await mf.dispatchFetch('http://localhost/api/health');
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ catalogSize: 1, embeddings: false });
    const db = await mf.getD1Database('DB');
    const r = await db
      .prepare("SELECT video_id FROM video_search WHERE video_search MATCH 'mathematics'")
      .all();
    expect(r.results).toHaveLength(1);
  });
  it('executes keyword retrieval and grounded explanation', async () => {
    const res = await post('/recommendations', { query: 'mathematics' });
    expect(res.status).toBe(200);
    const d = (await res.json()) as { videos: { content: { id: string }; breakdown: unknown }[] };
    expect(d.videos[0].content.id).toBe('test:real-db');
    expect(d.videos[0].breakdown).toHaveProperty('trust');
  });
  it('rejects client scores and out of range controls', async () => {
    expect((await post('/recommendations', { score: 100 })).status).toBe(422);
    expect((await post('/recommendations', { controls: { depth: 10 } })).status).toBe(422);
  });
  it('rejects malformed JSON and oversized requests', async () => {
    const bad = await mf.dispatchFetch('http://localhost/api/recommendations', {
      method: 'POST',
      body: '{',
    });
    expect(bad.status).toBe(400);
    expect((await post('/recommendations', { query: 'x'.repeat(300000) })).status).toBe(413);
  });
  it('protects catalog mutation and rejects unapproved video URLs', async () => {
    expect((await post('/admin/ingest', { source: 'youtube', urls: [] })).status).toBe(401);
    expect(
      (
        await post(
          '/admin/ingest',
          { source: 'youtube', urls: ['https://evil.test'] },
          'test-secret',
        )
      ).status,
    ).toBe(422);
  });
  it('applies feedback without retaining the profile on the server', async () => {
    const res = await post('/feedback', {
      profile: {},
      feedback: { id: 'test:real-db', kind: 'more' },
    });
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ profile: { topics: { Mathematics: 0.2 } } });
  });
  it('validates portable profile import', async () => {
    expect((await post('/profile/validate', { version: 1, saved: ['test:real-db'] })).status).toBe(
      200,
    );
    expect((await post('/profile/validate', { version: 42 })).status).toBe(422);
  });
  it('serves editorial graph with provenance', async () => {
    const res = await mf.dispatchFetch('http://localhost/api/graph');
    const graph = (await res.json()) as { nodes: unknown[]; edges: { provenance: string }[] };
    expect(graph.nodes.length).toBe(12);
    expect(graph.edges.every((e) => e.provenance.includes('editorial'))).toBe(true);
  });
  it('never invents a path for an unmatched learning goal', async () => {
    const res = await post('/paths', { goal: 'molecular gastronomy' });
    expect(await res.json()).toMatchObject({ steps: [] });
  });
  it('generates a catalog-backed learning path and strategy diagnostics', async () => {
    const path = await post('/paths', { goal: 'mathematics' });
    expect(await path.json()).toMatchObject({ steps: [{ video: { id: 'test:real-db' } }] });
    const res = await post('/evaluate', {});
    const d = (await res.json()) as { results: unknown[] };
    expect(d.results).toHaveLength(5);
  });
  it('serves docs and valid schemas', async () => {
    const res = await mf.dispatchFetch('http://localhost/api/openapi.json');
    expect(await res.json()).toHaveProperty('components.schemas.Recommendation');
  });
  it('does not allow arbitrary CORS origins', async () => {
    const res = await mf.dispatchFetch('http://localhost/api/health', {
      headers: { Origin: 'https://evil.test' },
    });
    expect(res.headers.get('access-control-allow-origin')).not.toBe('https://evil.test');
  });
  it('loads saved records independently of feed rank', async () => {
    const res = await post('/saved', { profile: { saved: ['test:real-db'] } });
    expect(await res.json()).toMatchObject({ videos: [{ content: { id: 'test:real-db' } }] });
  });
});

it('persists idempotent provenance and upgrades the creator identity with richer metadata', async () => {
  const { upsert, catalog } = await import('../src/catalog');
  const { fixture } = await import('./fixtures');
  const db = await mf.getD1Database('DB');
  const item = fixture(42, { id: 'test:idempotent', creatorId: 'oembed-handle' });
  await upsert(db, item);
  await upsert(db, item);
  await upsert(db, { ...item, creatorId: 'canonical-channel', subscribers: 1234 });
  const [record] = await catalog(db, 'test:idempotent');
  expect(record.creatorId).toBe('canonical-channel');
  expect(record.subscribers).toBe(1234);
  expect(record.provenance).toHaveLength(1);
  const count = await db
    .prepare('SELECT count(*) AS count FROM enrichment_jobs WHERE video_id=?')
    .bind(item.id)
    .first<{ count: number }>();
  expect(count?.count).toBe(1);
});

it('filters mixed resources, paginates a stable ranking, and publishes catalog revisions', async () => {
  const { upsert } = await import('../src/catalog');
  const { fixture } = await import('./fixtures');
  const db = await mf.getD1Database('DB');
  const before = (await (await mf.dispatchFetch('http://localhost/api/health')).json()) as {
    catalogRevision: number;
  };
  for (let i = 0; i < 32; i++)
    await upsert(
      db,
      fixture(100 + i, {
        id: `mixed:${i}`,
        kind: i % 2 ? 'article' : 'course',
        provider: i % 2 ? 'substack' : 'mit-ocw',
        sourceLabel: i % 2 ? 'Test Substack' : 'Test MIT',
        topics: i % 3 ? ['Mathematics'] : ['Physics'],
      }),
    );
  const response = await post('/recommendations', {
    kind: 'article',
    providers: ['substack'],
    limit: 6,
    profile: { topics: { Mathematics: 0.8 } },
    controls: { exploration: 0.77 },
  });
  const first = (await response.json()) as {
    videos: { content: { id: string; kind: string; provider: string } }[];
    total: number;
    hasMore: boolean;
    catalogRevision: number;
  };
  expect(first.videos).toHaveLength(6);
  expect(
    first.videos.every(
      (row) => row.content.kind === 'article' && row.content.provider === 'substack',
    ),
  ).toBe(true);
  expect(first.total).toBe(16);
  expect(first.hasMore).toBe(true);
  expect(first.catalogRevision).toBeGreaterThan(before.catalogRevision);
  const second = (await (
    await post('/recommendations', {
      kind: 'article',
      providers: ['substack'],
      offset: 6,
      limit: 6,
      profile: { topics: { Mathematics: 0.8 } },
      controls: { exploration: 0.77 },
    })
  ).json()) as typeof first;
  expect(
    second.videos.some((row) =>
      first.videos.some((previous) => previous.content.id === row.content.id),
    ),
  ).toBe(false);
  const detail = await mf.dispatchFetch(
    `http://localhost/api/videos/${encodeURIComponent(first.videos[0].content.id)}`,
  );
  expect(await detail.json()).toMatchObject({ video: { kind: 'article', provider: 'substack' } });
  const sources = (await (await mf.dispatchFetch('http://localhost/api/sources')).json()) as {
    sources: { provider: string }[];
  };
  expect(sources.sources.some((s) => s.provider === 'khan-academy')).toBe(true);
});

it('can disable automatic source fetching without disabling discovery from the catalog', async () => {
  const response = await post('/discovery/refresh', {});
  expect(await response.json()).toMatchObject({ scheduled: 0 });
});

it('coalesces concurrent source refreshes and applies a cooldown after success', async () => {
  const { vi } = await import('vitest');
  const { scheduleDiscovery } = await import('../src/discovery');
  const db = await mf.getD1Database('DB');
  let release: ((value: Response) => void) | undefined;
  const delayed = new Promise<Response>((resolve) => {
    release = resolve;
  });
  const fetcher = vi.fn(() => delayed);
  vi.stubGlobal('fetch', fetcher);
  const pending: Promise<unknown>[] = [];
  const ctx = {
    waitUntil: (promise: Promise<unknown>) => {
      pending.push(promise);
    },
  };
  try {
    const counts = await Promise.all([
      scheduleDiscovery(db, ctx, { kind: 'video', providers: ['khan-academy'] }),
      scheduleDiscovery(db, ctx, { kind: 'video', providers: ['khan-academy'] }),
    ]);
    expect(counts.reduce((a, b) => a + b, 0)).toBe(1);
    expect(pending).toHaveLength(1);
    release?.(
      new Response(
        `<?xml version="1.0"?><feed xmlns:yt="urn:test"><title>Khan Academy</title><entry><yt:videoId>abcdefghijk</yt:videoId><yt:channelId>test-channel</yt:channelId><title>Introduction to mathematics</title><author><name>Khan Academy</name></author><published>2026-10-01T00:00:00Z</published></entry></feed>`,
      ),
    );
    await Promise.all(pending);
    expect(await scheduleDiscovery(db, ctx, { kind: 'video', providers: ['khan-academy'] })).toBe(
      0,
    );
    expect(fetcher).toHaveBeenCalledTimes(1);
    const row = await db
      .prepare('SELECT status,imported FROM discovery_refreshes WHERE source_key=?')
      .bind('khan-videos')
      .first();
    expect(row).toMatchObject({ status: 'idle', imported: 1 });
  } finally {
    release?.(new Response(''));
    await Promise.allSettled(pending);
    vi.unstubAllGlobals();
  }
});

it('serves article reading text on details without inflating feed responses', async () => {
  const { upsert } = await import('../src/catalog');
  const { fixtureCatalog } = await import('./fixtures');
  const db = await mf.getD1Database('DB');
  const item = {
    ...fixtureCatalog[0],
    id: 'substack:reader-test',
    provider: 'substack',
    kind: 'article' as const,
    reading: { text: 'First paragraph.\n\nSecond paragraph.', truncated: false },
  };
  await upsert(db, item);
  const detail = await mf.dispatchFetch('http://localhost/api/videos/substack%3Areader-test');
  expect(await detail.json()).toMatchObject({ reading: item.reading, video: { id: item.id } });
  const feed = (await (await post('/recommendations', { kind: 'article', limit: 60 })).json()) as {
    videos: { content: { reading?: unknown } }[];
  };
  expect(feed.videos.every((row) => row.content.reading === undefined)).toBe(true);
});

it('discovers broad YouTube pages with batched metadata and enforces the daily search budget', async () => {
  const { vi } = await import('vitest');
  const { discoverYouTube } = await import('../src/youtube-discovery');
  const { sources } = await import('../src/sources');
  const db = await mf.getD1Database('DB');
  const source = sources.find((s) => s.id === 'youtube-search-math')!;
  const fetcher = vi.fn(async (raw: string) => {
    const url = new URL(raw);
    if (url.pathname.endsWith('/search'))
      return Response.json({
        nextPageToken: 'page-two',
        items: [{ id: { videoId: 'abcdefghijk' } }, { id: { videoId: 'lmnopqrstuv' } }],
      });
    if (url.pathname.endsWith('/videos'))
      return Response.json({
        items: ['abcdefghijk', 'lmnopqrstuv'].map((id) => ({
          id,
          snippet: {
            title: 'Mathematics lecture',
            description: 'An educational lecture.',
            channelId: 'test-channel',
            channelTitle: 'Verified source',
            publishedAt: '2026-10-01T00:00:00Z',
          },
          contentDetails: { duration: 'PT30M' },
        })),
      });
    return Response.json({
      items: [{ id: 'test-channel', statistics: { subscriberCount: '900' } }],
    });
  });
  vi.stubGlobal('fetch', fetcher);
  try {
    const rows = await discoverYouTube(db, source, 'private-test-key');
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({ duration: 1800, subscribers: 900, kind: 'video' });
    expect(fetcher).toHaveBeenCalledTimes(3);
    expect(fetcher.mock.calls[1][0]).toContain('id=abcdefghijk,lmnopqrstuv');
    expect(JSON.stringify(rows)).not.toContain('private-test-key');
    await discoverYouTube(db, source, 'private-test-key');
    expect(new URL(fetcher.mock.calls[3][0]).searchParams.get('pageToken')).toBe('page-two');
    await db.prepare('UPDATE youtube_search_budget SET calls=60').run();
    const before = fetcher.mock.calls.length;
    await expect(discoverYouTube(db, source, 'private-test-key')).rejects.toThrow('budget');
    expect(fetcher).toHaveBeenCalledTimes(before);
  } finally {
    vi.unstubAllGlobals();
  }
});
