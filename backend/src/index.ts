import { catalogRevision, discoveryStatus, scheduleDiscovery, sourceCatalog } from './discovery';
import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { bodyLimit } from 'hono/body-limit';
import { HTTPException } from 'hono/http-exception';
import { z } from 'zod';
import { articleDocument, catalog, catalogByIds, publicContent } from './catalog';
import { applyFeedback, rank } from './engine';
import {
  controlsSchema,
  feedbackSchema,
  presets,
  profileSchema,
  recommendSchema,
  type RecommendationRequest,
} from './schema';
import {
  HackerNewsProvider,
  HackerTubeProvider,
  YouTubeProvider,
  SourceError,
  datasetSchema,
  ingest,
} from './providers';
import { MODEL, embed, processEnrichment, type EmbeddingEnv } from './embeddings';
import { evaluate } from './evaluation';
const app = new Hono<{ Bindings: EmbeddingEnv }>();
app.use(
  '*',
  cors({
    origin: (origin, c) => (origin === c.env.CORS_ORIGIN ? origin : ''),
    allowMethods: ['GET', 'POST', 'OPTIONS'],
    allowHeaders: ['Content-Type', 'Authorization'],
  }),
);
app.use(
  '*',
  bodyLimit({
    maxSize: 256 * 1024,
    onError: (c) => c.json({ error: 'Request exceeds 256 KB.' }, 413),
  }),
);
app.use('/api/*', async (c, next) => {
  if (c.req.method === 'POST' && c.env.API_RATE_LIMITER) {
    const { success } = await c.env.API_RATE_LIMITER.limit({ key: c.req.path });
    if (!success) return c.json({ error: 'This endpoint is busy. Please retry in a minute.' }, 429);
  }
  await next();
});
app.use('*', async (c, next) => {
  c.header('X-Content-Type-Options', 'nosniff');
  c.header('Referrer-Policy', 'strict-origin-when-cross-origin');
  c.header('Cache-Control', 'no-store');
  await next();
});
async function parse<T extends z.ZodType>(request: Request, schema: T): Promise<z.infer<T>> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    throw new HTTPException(400, { message: 'Expected a JSON body.' });
  }
  return schema.parse(body);
}
async function recommendation(env: EmbeddingEnv, req: RecommendationRequest) {
  const items = (await catalog(env.DB)).map((v) =>
    v.embeddingModel && v.embeddingModel !== MODEL ? { ...v, embedding: undefined } : v,
  );
  let vector: number[] | undefined,
    mode = 'keyword';
  try {
    vector = await embed(env, req.query);
    if (vector) mode = 'semantic';
  } catch {
    mode = 'keyword-fallback';
  }
  return { items, vector, mode };
}
const expose = (row: ReturnType<typeof rank>[number]) => ({
  ...row,
  content: publicContent(row.content),
});
app.get('/api/health', async (c) => {
  const count = await c.env.DB.prepare('SELECT count(*) AS count FROM videos').first<{
    count: number;
  }>();
  return c.json({
    status: 'ok',
    catalogSize: count?.count ?? 0,
    embeddings: c.env.EMBEDDINGS_ENABLED === 'true' && Boolean(c.env.AI),
    catalogLimit: 2000,
    catalogRevision: await catalogRevision(c.env.DB),
    signals: await c.env.DB.prepare(
      'SELECT sum(duration IS NOT NULL) AS duration,sum(published_at IS NOT NULL) AS recency,sum(depth IS NOT NULL) AS depth,(SELECT count(*) FROM creators WHERE subscribers IS NOT NULL) AS creators,(SELECT count(*) FROM community_endorsements) AS trust FROM videos',
    ).first(),
    discovery: await discoveryStatus(c.env.DB),
    sources: (
      await c.env.DB.prepare(
        'SELECT provider,content_kind AS kind,count(*) AS count FROM videos GROUP BY provider,content_kind',
      ).all()
    ).results,
  });
});
app.get('/api/presets', (c) => c.json(presets));
app.get('/api/topics', async (c) =>
  c.json(
    (
      await c.env.DB.prepare(
        'SELECT t.id,t.name,count(vt.video_id) AS count FROM topics t LEFT JOIN video_topics vt ON t.id=vt.topic_id GROUP BY t.id ORDER BY count DESC,t.name',
      ).all()
    ).results,
  ),
);
async function recommendationFeed(
  env: EmbeddingEnv,
  ctx: Pick<ExecutionContext, 'waitUntil'>,
  req: RecommendationRequest,
) {
  if (env.DISCOVERY_ENABLED === 'true')
    await scheduleDiscovery(env.DB, ctx, req, env.YOUTUBE_API_KEY);
  const { items, vector, mode } = await recommendation(env, req);
  const total = rank(items, { ...req, strategy: 'hybrid', limit: items.length }, vector).length;
  const rows = rank(
    items,
    { ...req, limit: Math.min(items.length, req.offset + req.limit) },
    vector,
  ).slice(req.offset, req.offset + req.limit);
  return {
    videos: rows.map(expose),
    mode,
    candidates: items.length,
    total,
    offset: req.offset,
    hasMore: req.offset + rows.length < total,
    request: req,
    catalogRevision: await catalogRevision(env.DB),
    discovery: await discoveryStatus(env.DB),
    algorithmVersion: 'open-algo-2',
    controls: req.controls,
  };
}
app.post('/api/recommendations', async (c) =>
  c.json(await recommendationFeed(c.env, c.executionCtx, await parse(c.req.raw, recommendSchema))),
);
app.post('/api/search', async (c) =>
  c.json(await recommendationFeed(c.env, c.executionCtx, await parse(c.req.raw, recommendSchema))),
);
app.get('/api/sources', async (c) =>
  c.json({
    sources: await sourceCatalog(c.env.DB),
    discovery: await discoveryStatus(c.env.DB),
    enabled: c.env.DISCOVERY_ENABLED === 'true',
    youtubeReady: Boolean(c.env.YOUTUBE_API_KEY),
  }),
);
app.post('/api/discovery/refresh', async (c) => {
  const req = await parse(c.req.raw, recommendSchema);
  const scheduled =
    c.env.DISCOVERY_ENABLED === 'true'
      ? await scheduleDiscovery(c.env.DB, c.executionCtx, req, c.env.YOUTUBE_API_KEY)
      : 0;
  return c.json({ scheduled, discovery: await discoveryStatus(c.env.DB) });
});
app.post('/api/saved', async (c) => {
  const req = await parse(c.req.raw, recommendSchema);
  const items = await catalogByIds(c.env.DB, req.profile.saved);
  return c.json({
    videos: rank(items, { ...req, query: '', topic: undefined, limit: 1000 }).map(expose),
    mode: 'catalog',
    candidates: items.length,
  });
});
app.get('/api/discover', async (c) => {
  const items = await catalog(c.env.DB);
  return c.json({
    videos: rank(items, recommendSchema.parse({ kind: 'video' })).map(expose),
    candidates: items.length,
  });
});
app.get('/api/videos/:id', async (c) => {
  const [video] = await catalog(c.env.DB, c.req.param('id'));
  if (!video) throw new HTTPException(404, { message: 'Video not found.' });
  const all = await catalog(c.env.DB);
  return c.json({
    video: publicContent(video),
    reading: video.kind === 'article' ? await articleDocument(c.env.DB, video.id) : null,
    related: rank(
      all.filter((v) => v.id !== video.id),
      recommendSchema.parse({ query: video.topics.join(' '), limit: 6 }),
    ).map(expose),
  });
});
app.post('/api/explanations/:id', async (c) => {
  const req = await parse(c.req.raw, recommendSchema),
    { items, vector, mode } = await recommendation(c.env, req);
  const video = items.find((v) => v.id === c.req.param('id'));
  if (!video) throw new HTTPException(404, { message: 'Video not found.' });
  const row =
    rank(items, { ...req, limit: 60 }, vector).find((r) => r.content.id === video.id) ??
    rank([video], { ...req, query: '', topic: undefined }, undefined)[0];
  return c.json({ ...expose(row), mode, strategy: req.strategy, algorithmVersion: 'open-algo-1' });
});
app.post('/api/feedback', async (c) => {
  const body = await parse(
    c.req.raw,
    z.object({ profile: profileSchema, feedback: feedbackSchema }).strict(),
  );
  const [v] = await catalog(c.env.DB, body.feedback.id);
  if (!v) throw new HTTPException(404, { message: 'Video not found.' });
  return c.json({ profile: applyFeedback(body.profile, v, body.feedback.kind) });
});
app.post('/api/profile/validate', async (c) =>
  c.json({ profile: await parse(c.req.raw, profileSchema) }),
);
app.get('/api/graph', async (c) => {
  const [nodes, edges] = await c.env.DB.batch([
    c.env.DB.prepare(
      'SELECT c.*,count(vc.video_id) AS videoCount FROM concepts c LEFT JOIN video_concepts vc ON vc.concept_id=c.id GROUP BY c.id',
    ),
    c.env.DB.prepare('SELECT * FROM concept_relationships'),
  ]);
  return c.json({ nodes: nodes.results, edges: edges.results });
});
app.get('/api/graph/:id', async (c) => {
  const id = c.req.param('id');
  const node = await c.env.DB.prepare('SELECT * FROM concepts WHERE id=?').bind(id).first();
  if (!node) throw new HTTPException(404, { message: 'Concept not found.' });
  const videos = (await catalog(c.env.DB))
    .filter((v) => v.concepts.includes(id))
    .map(publicContent);
  const relationships = (
    await c.env.DB.prepare('SELECT * FROM concept_relationships WHERE source_id=? OR target_id=?')
      .bind(id, id)
      .all()
  ).results;
  return c.json({ node, videos, relationships });
});
const pathSchema = z
  .object({
    goal: z.string().min(3).max(500),
    profile: profileSchema.default(() => profileSchema.parse({})),
    controls: controlsSchema.default(() => controlsSchema.parse({})),
    limit: z.number().int().min(1).max(20).default(8),
  })
  .strict();
app.post('/api/paths', async (c) => {
  const body = await parse(c.req.raw, pathSchema);
  const req = recommendSchema.parse({
    query: body.goal,
    profile: body.profile,
    controls: body.controls,
    limit: body.limit,
  });
  const { items, vector, mode } = await recommendation(c.env, req);
  const nodes = (
    await c.env.DB.prepare('SELECT * FROM concepts').all<{
      id: string;
      name: string;
      description: string;
    }>()
  ).results;
  const edges = (
    await c.env.DB.prepare(
      "SELECT source_id,target_id FROM concept_relationships WHERE kind='prerequisite'",
    ).all<{ source_id: string; target_id: string }>()
  ).results;
  const depth = (id: string, seen = new Set<string>()): number => {
    if (seen.has(id)) return 0;
    seen.add(id);
    return Math.max(
      0,
      ...edges.filter((e) => e.target_id === id).map((e) => 1 + depth(e.source_id, new Set(seen))),
    );
  };
  const ranked = rank(items, req, vector);
  ranked.sort(
    (a, b) =>
      Math.max(0, ...a.content.concepts.map((id) => depth(id))) -
        Math.max(0, ...b.content.concepts.map((id) => depth(id))) ||
      (a.content.depth ?? 0.5) - (b.content.depth ?? 0.5) ||
      b.score - a.score,
  );
  return c.json({
    id: crypto.randomUUID(),
    goal: body.goal,
    mode,
    steps: ranked.map((r, i) => ({
      order: i + 1,
      video: publicContent(r.content),
      reason: `${r.reason} Ordered using editorial prerequisite suggestions and estimated difficulty.`,
      completed: false,
    })),
    concepts: nodes.filter((n) => ranked.some((r) => r.content.concepts.includes(n.id))),
    notice:
      'Suggested learning order from the catalog. Coverage may be incomplete; prerequisite relationships are editorial estimates.',
  });
});
app.post('/api/evaluate', async (c) => {
  const req = await parse(c.req.raw, recommendSchema);
  const { items, vector, mode } = await recommendation(c.env, req);
  const positive = new Set(
    req.profile.feedback.filter((f) => ['more', 'discovery'].includes(f.kind)).map((f) => f.id),
  );
  const judgments = Object.fromEntries(
    items.filter((v) => positive.has(v.id)).map((v) => [v.id, 1]),
  );
  return c.json({
    results: evaluate(items, req, judgments, vector),
    mode,
    judgments: Object.keys(judgments).length,
    note: 'Same candidate set; relevance metrics use explicit positive feedback only. Missing judgments are not negative labels. No comparison with YouTube.',
  });
});
app.use('/api/admin/*', async (c, next) => {
  const expected = c.env.ADMIN_TOKEN,
    provided = c.req.header('Authorization')?.replace(/^Bearer /, '') ?? '';
  if (!expected || !provided)
    throw new HTTPException(401, {
      message: 'Configure ADMIN_TOKEN and send it as a Bearer token.',
    });
  const enc = new TextEncoder();
  const a = await crypto.subtle.digest('SHA-256', enc.encode(expected)),
    b = await crypto.subtle.digest('SHA-256', enc.encode(provided));
  if (!crypto.subtle.timingSafeEqual(a, b))
    throw new HTTPException(401, { message: 'Invalid admin token.' });
  await next();
});
app.post('/api/admin/ingest', async (c) => {
  const b = await parse(
    c.req.raw,
    z
      .object({
        source: z.enum(['youtube', 'hackernews', 'hackertube']),
        urls: z.array(z.string().max(500)).max(25).optional(),
        limit: z.number().int().min(1).max(100).default(30),
        dataset: datasetSchema.optional(),
      })
      .strict(),
  );
  const yt = new YouTubeProvider(c.env.DB, c.env.YOUTUBE_API_KEY);
  const provider =
    b.source === 'youtube'
      ? yt
      : b.source === 'hackernews'
        ? new HackerNewsProvider(c.env.DB, yt)
        : new HackerTubeProvider(yt);
  const input =
    b.source === 'youtube' ? (b.urls ?? []) : b.source === 'hackernews' ? b.limit : b.dataset;
  const result = await ingest(c.env.DB, provider, input);
  return c.json(result);
});
app.post('/api/admin/enrich', async (c) => c.json(await processEnrichment(c.env)));
app.get('/api/admin/runs', async (c) =>
  c.json(
    (await c.env.DB.prepare('SELECT * FROM ingestion_runs ORDER BY started_at DESC LIMIT 30').all())
      .results,
  ),
);
app.get('/api/openapi.json', (c) =>
  c.json({
    openapi: '3.1.0',
    info: { title: 'Open Algo API', version: '1.0.0' },
    paths: openApiPaths(),
    components: {
      securitySchemes: { AdminToken: { type: 'http', scheme: 'bearer' } },
      schemas: {
        Recommendation: z.toJSONSchema(recommendSchema),
        Profile: z.toJSONSchema(profileSchema),
        PathRequest: z.toJSONSchema(pathSchema),
        FeedbackRequest: z.toJSONSchema(
          z.object({ profile: profileSchema, feedback: feedbackSchema }).strict(),
        ),
        ImportRequest: z.toJSONSchema(
          z
            .object({
              source: z.enum(['youtube', 'hackernews', 'hackertube']),
              urls: z.array(z.string().max(500)).max(25).optional(),
              limit: z.number().int().min(1).max(100).default(30),
              dataset: datasetSchema.optional(),
            })
            .strict(),
        ),
      },
    },
    servers: [{ url: new URL(c.req.url).origin }],
  }),
);
app.get('/api/docs', (c) =>
  c.html(
    `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><title>Open Algo API</title></head><body><div id="api"></div><script src="https://unpkg.com/@scalar/api-reference"></script><script>Scalar.createApiReference('#api',{url:'/api/openapi.json'})</script></body></html>`,
  ),
);
async function refreshStaleMetadata(env: EmbeddingEnv) {
  const stale = (
    await env.DB.prepare(
      "SELECT id,external_id FROM videos WHERE content_kind='video' AND id LIKE 'youtube:%' AND julianday(fetched_at) < julianday('now','-27 days') ORDER BY fetched_at LIMIT 5",
    ).all<{ id: string; external_id: string }>()
  ).results;
  const provider = new YouTubeProvider(env.DB, env.YOUTUBE_API_KEY);
  for (const v of stale) {
    try {
      const records = await provider.fetchRecords([v.external_id]);
      if (records.length) {
        const { upsert } = await import('./catalog');
        await upsert(env.DB, records[0]);
      } else await env.DB.prepare('DELETE FROM videos WHERE id=?').bind(v.id).run();
    } catch {
      console.error(JSON.stringify({ event: 'metadata_refresh_failed', id: v.id }));
    }
  }
  await env.DB.prepare(
    "DELETE FROM videos WHERE content_kind='video' AND id LIKE 'youtube:%' AND julianday(fetched_at) < julianday('now','-29 days')",
  ).run();
  await env.DB.prepare(
    "DELETE FROM creators WHERE id LIKE 'youtube:%' AND NOT EXISTS(SELECT 1 FROM videos WHERE creator_id=creators.id)",
  ).run();
}
function openApiPaths() {
  const paths: Record<string, unknown> = {};
  for (const [path, method, schema, description] of [
    ['/api/health', 'get', '', 'Catalog health'],
    ['/api/discover', 'get', '', 'Discovery feed'],
    ['/api/topics', 'get', '', 'Topic counts'],
    ['/api/sources', 'get', '', 'Configured publishers and source status'],
    [
      '/api/discovery/refresh',
      'post',
      'Recommendation',
      'Refresh eligible public sources with cooldown',
    ],
    ['/api/videos/{id}', 'get', '', 'Video and related records'],
    ['/api/recommendations', 'post', 'Recommendation', 'Explainable personalized ranking'],
    ['/api/search', 'post', 'Recommendation', 'Semantic and keyword search'],
    ['/api/saved', 'post', 'Recommendation', 'Resolve saved video IDs'],
    ['/api/admin/ingest', 'post', 'ImportRequest', 'Import source records (requires admin token)'],
    ['/api/admin/enrich', 'post', '', 'Process enrichment jobs (requires admin token)'],
    ['/api/admin/runs', 'get', '', 'Read ingestion runs (requires admin token)'],
    ['/api/explanations/{id}', 'post', 'Recommendation', 'Feature contributions'],
    ['/api/profile/validate', 'post', 'Profile', 'Validate portable profile without storing it'],
    ['/api/feedback', 'post', 'FeedbackRequest', 'Apply feedback to local profile'],
    ['/api/graph', 'get', '', 'Editorial concept graph'],
    ['/api/graph/{id}', 'get', '', 'Concept and associated catalog'],
    ['/api/paths', 'post', 'PathRequest', 'Generate a suggested learning sequence'],
    ['/api/evaluate', 'post', 'Recommendation', 'Compare five strategies'],
    ['/api/presets', 'get', '', 'Algorithm presets'],
  ])
    paths[path] = {
      [method]: {
        summary: description,
        ...(path.startsWith('/api/admin/') ? { security: [{ AdminToken: [] }] } : {}),
        ...(path.includes('{id}')
          ? { parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }] }
          : {}),
        ...(schema
          ? {
              requestBody: {
                required: true,
                content: {
                  'application/json': { schema: { $ref: `#/components/schemas/${schema}` } },
                },
              },
            }
          : {}),
        responses: { '200': { description: 'Success' }, '422': { description: 'Invalid request' } },
      },
    };
  return paths;
}
app.notFound((c) => c.json({ error: 'Endpoint not found.' }, 404));
app.onError((error, c) => {
  if (error instanceof z.ZodError)
    return c.json(
      {
        error: 'Request validation failed.',
        issues: error.issues.map((i) => ({ path: i.path, message: i.message })),
      },
      422,
    );
  if (error instanceof HTTPException) return c.json({ error: error.message }, error.status);
  if (error instanceof SourceError)
    return c.json({ error: error.message }, error.status === 503 ? 503 : 502);
  console.error(JSON.stringify({ event: 'request_error', path: c.req.path, type: error.name }));
  return c.json(
    { error: 'The request could not be completed. Check service configuration and retry.' },
    500,
  );
});
export default {
  fetch: app.fetch,
  async scheduled(_event: ScheduledController, env: EmbeddingEnv, ctx: ExecutionContext) {
    ctx.waitUntil(
      (async () => {
        await env.DB.prepare('DELETE FROM source_cache WHERE expires_at<?').bind(Date.now()).run();
        await refreshStaleMetadata(env);
        if (env.HN_INGEST_ENABLED === 'true')
          try {
            await ingest(
              env.DB,
              new HackerNewsProvider(env.DB, new YouTubeProvider(env.DB, env.YOUTUBE_API_KEY)),
              40,
            );
          } catch {
            console.error(JSON.stringify({ event: 'scheduled_ingest_failed' }));
          }
        if (env.DISCOVERY_ENABLED === 'true')
          await scheduleDiscovery(env.DB, ctx, undefined, env.YOUTUBE_API_KEY);
        await processEnrichment(env);
      })(),
    );
  },
} satisfies ExportedHandler<EmbeddingEnv>;
