import { discoverYouTube } from './youtube-discovery';
import { sources, loadSource, type SourceDefinition } from './sources';
import { upsert } from './catalog';
import type { RecommendationRequest } from './schema';
export type DiscoveryStatus = {
  refreshing: boolean;
  pending: number;
  failed: number;
  lastCompletedAt: string | null;
};
export async function discoveryStatus(db: D1Database): Promise<DiscoveryStatus> {
  const row = await db
    .prepare(
      "SELECT sum(CASE WHEN status='running' AND lease_until>? THEN 1 ELSE 0 END) AS pending,sum(CASE WHEN status='failed' THEN 1 ELSE 0 END) AS failed,max(completed_at) AS completed FROM discovery_refreshes",
    )
    .bind(Date.now())
    .first<{ pending: number | null; failed: number | null; completed: string | null }>();
  return {
    refreshing: Boolean(row?.pending),
    pending: row?.pending ?? 0,
    failed: row?.failed ?? 0,
    lastCompletedAt: row?.completed ?? null,
  };
}
export async function catalogRevision(db: D1Database) {
  return (
    (
      await db
        .prepare('SELECT revision FROM catalog_state WHERE id=1')
        .first<{ revision: number }>()
    )?.revision ?? 0
  );
}
export async function sourceCatalog(db: D1Database) {
  const counts = (
    await db
      .prepare(
        'SELECT provider,content_kind,count(*) AS count FROM videos GROUP BY provider,content_kind',
      )
      .all<{ provider: string; content_kind: string; count: number }>()
  ).results;
  const states = (
    await db
      .prepare(
        'SELECT source_key,status,imported,error,completed_at,next_refresh_at FROM discovery_refreshes',
      )
      .all<{
        source_key: string;
        status: string;
        imported: number;
        error: string | null;
        completed_at: string | null;
        next_refresh_at: number;
      }>()
  ).results;
  return sources.map((source) => ({
    ...source,
    count:
      counts.find((c) => c.provider === source.provider && c.content_kind === source.kind)?.count ??
      0,
    refresh: states.find((s) => s.source_key === source.id) ?? null,
  }));
}
export async function refreshSource(db: D1Database, source: SourceDefinition, youtubeKey?: string) {
  try {
    const records =
      source.type === 'youtube-search' && youtubeKey
        ? await discoverYouTube(db, source, youtubeKey)
        : await loadSource(source);
    for (const item of records) await upsert(db, item);
    await db
      .prepare(
        "UPDATE discovery_refreshes SET status='idle',lease_until=0,next_refresh_at=?,completed_at=?,imported=?,error=NULL WHERE source_key=?",
      )
      .bind(
        Date.now() + (source.type === 'youtube-search' ? 6 * 3600_000 : 3600_000),
        new Date().toISOString(),
        records.length,
        source.id,
      )
      .run();
  } catch (error) {
    await db
      .prepare(
        "UPDATE discovery_refreshes SET status='failed',lease_until=0,next_refresh_at=?,error='Publisher could not be refreshed; retry is scheduled.' WHERE source_key=?",
      )
      .bind(Date.now() + (source.type === 'youtube-search' ? 6 * 3600_000 : 5 * 60_000), source.id)
      .run();
    console.warn(
      JSON.stringify({
        event: 'discovery_source_failed',
        source: source.id,
        reason: error instanceof Error ? error.message.slice(0, 200) : 'Unknown source error',
      }),
    );
  }
}
export async function scheduleDiscovery(
  db: D1Database,
  ctx: Pick<ExecutionContext, 'waitUntil'>,
  request?: Pick<RecommendationRequest, 'kind' | 'providers' | 'topic'>,
  youtubeKey?: string,
) {
  const priorities = sources
    .filter(
      (s) =>
        (s.type !== 'youtube-search' || Boolean(youtubeKey)) &&
        (!request?.kind || s.kind === request.kind) &&
        (!request?.providers.length || request.providers.includes(s.provider)),
    )
    .sort(
      (a, b) =>
        Number(Boolean(request?.topic && b.topics.includes(request.topic))) -
        Number(Boolean(request?.topic && a.topics.includes(request.topic))),
    );
  const claimed: SourceDefinition[] = [];
  for (const source of priorities) {
    if (claimed.length === 3) break;
    const now = Date.now();
    const lease = await db
      .prepare(
        "INSERT INTO discovery_refreshes(source_key,status,lease_until,next_refresh_at) VALUES(?,'running',?,0) ON CONFLICT(source_key) DO UPDATE SET status='running',lease_until=excluded.lease_until WHERE discovery_refreshes.lease_until<? AND discovery_refreshes.next_refresh_at<=?",
      )
      .bind(source.id, now + 120000, now, now)
      .run();
    if (lease.meta.changes) claimed.push(source);
  }
  // Bounded fan-out: a single response never owns an unbounded crawling job.
  if (claimed.length)
    ctx.waitUntil(
      Promise.allSettled(claimed.map((source) => refreshSource(db, source, youtubeKey))),
    );
  return claimed.length;
}
