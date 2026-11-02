import { z } from 'zod';
import { SourceError, YouTubeProvider } from './providers';
import type { SourceDefinition } from './sources';
const resultSchema = z.object({
  nextPageToken: z.string().optional(),
  items: z.array(z.object({ id: z.object({ videoId: z.string().regex(/^[\w-]{11}$/) }) })),
});
export async function discoverYouTube(db: D1Database, source: SourceDefinition, key: string) {
  // Conservative application budget, separate from the quota of the Google project.
  const day = new Date().toISOString().slice(0, 10);
  const budget = await db
    .prepare(
      'INSERT INTO youtube_search_budget(day,calls) VALUES(?,1) ON CONFLICT(day) DO UPDATE SET calls=calls+1 WHERE calls<60 RETURNING calls',
    )
    .bind(day)
    .first();
  if (!budget) throw new SourceError('Daily discovery search budget reached.');
  const state = await db
    .prepare('SELECT next_page,page_count FROM youtube_search_pages WHERE source_key=?')
    .bind(source.id)
    .first<{ next_page: string | null; page_count: number }>();
  const url = new URL(source.url);
  url.searchParams.set('part', 'snippet');
  url.searchParams.set('type', 'video');
  url.searchParams.set('maxResults', '25');
  url.searchParams.set('safeSearch', 'strict');
  url.searchParams.set('videoEmbeddable', 'true');
  url.searchParams.set('relevanceLanguage', 'en');
  url.searchParams.set('key', key);
  if (state?.next_page) url.searchParams.set('pageToken', state.next_page);
  // One search attempt per reservation. Never retry searches invisibly against quota.
  const response = await fetch(url.href, {
    signal: AbortSignal.timeout(12000),
    redirect: 'manual',
  });
  if (!response.ok) {
    await response.body?.cancel();
    // Tokens can expire between refresh cycles. Start the next scheduled cycle from page one.
    if (response.status === 400)
      await db.prepare('DELETE FROM youtube_search_pages WHERE source_key=?').bind(source.id).run();
    throw new SourceError(
      `YouTube discovery returned HTTP ${response.status}; check API enablement, key restrictions and quota.`,
    );
  }
  const data = resultSchema.parse(await response.json());
  const records = await new YouTubeProvider(db, key).fetchRecords(
    data.items.map((item) => item.id.videoId),
  );
  const pages = (state?.page_count ?? 0) + 1;
  await db
    .prepare(
      'INSERT INTO youtube_search_pages(source_key,next_page,page_count) VALUES(?,?,?) ON CONFLICT(source_key) DO UPDATE SET next_page=excluded.next_page,page_count=excluded.page_count',
    )
    .bind(source.id, pages < 10 ? (data.nextPageToken ?? null) : null, pages < 10 ? pages : 0)
    .run();
  for (const record of records) {
    record.kind = 'video';
    record.provenance.push({
      source: source.name,
      url: `https://www.youtube.com/results?search_query=${encodeURIComponent(new URL(source.url).searchParams.get('q') ?? '')}`,
      observedAt: new Date().toISOString(),
    });
  }
  return records;
}
