import { courseText } from './publisher-text';
import { decodeHTML } from 'entities';
import type { Content, Evidence, ArticleReading } from './schema';
export type CatalogRow = {
  content_kind: Content['kind'];
  source_label: string | null;
  id: string;
  provider: string;
  external_id: string;
  url: string;
  title: string;
  description: string;
  creator_id: string;
  creator: string;
  thumbnail: string | null;
  published_at: string | null;
  duration: number | null;
  depth: number | null;
  format: string | null;
  summary: string | null;
  subscribers: number | null;
  estimates: string;
  prerequisites: string;
  topics: string;
  concepts: string;
  provenance: string;
  evidence: string;
  vector: string | null;
  model: string | null;
};
const select = `SELECT v.*, c.name AS creator, c.subscribers,
 COALESCE((SELECT json_group_array(t.name) FROM video_topics vt JOIN topics t ON t.id=vt.topic_id WHERE vt.video_id=v.id),'[]') AS topics,
 COALESCE((SELECT json_group_array(cn.id) FROM video_concepts vc JOIN concepts cn ON cn.id=vc.concept_id WHERE vc.video_id=v.id),'[]') AS concepts,
 COALESCE((SELECT json_group_array(json_object('source',p.source,'url',p.url,'observedAt',p.observed_at)) FROM provenance p WHERE p.video_id=v.id),'[]') AS provenance,
 COALESCE((SELECT json_group_array(json_object('source',e.source,'url',e.url,'observedAt',e.observed_at,'points',e.points)) FROM community_endorsements e WHERE e.video_id=v.id),'[]') AS evidence,
 em.vector,em.model FROM videos v JOIN creators c ON c.id=v.creator_id LEFT JOIN embeddings em ON em.video_id=v.id`;
export function mapRow(r: CatalogRow): Content {
  return {
    kind: r.content_kind ?? 'video',
    sourceLabel: r.source_label ?? (r.provider === 'youtube' ? 'YouTube' : r.provider),
    id: r.id,
    provider: r.provider,
    externalId: r.external_id,
    url: r.url,
    title: decodeHTML(r.title),
    description:
      r.content_kind === 'course' ? courseText(r.description) : decodeHTML(r.description),
    creatorId: r.creator_id,
    creator: r.creator,
    thumbnail: r.thumbnail,
    publishedAt: r.published_at,
    duration: r.duration,
    subscribers: r.subscribers,
    depth: r.depth,
    format: r.format,
    summary: r.summary,
    topics: JSON.parse(r.topics),
    concepts: JSON.parse(r.concepts),
    prerequisites: JSON.parse(r.prerequisites),
    estimates: JSON.parse(r.estimates),
    provenance: JSON.parse(r.provenance),
    evidence: JSON.parse(r.evidence),
    embedding: r.vector ? JSON.parse(r.vector) : undefined,
    embeddingModel: r.model ?? undefined,
  };
}
// Bound the initial catalog scan explicitly. See architecture for the scaling boundary.
export async function catalog(db: D1Database, id?: string): Promise<Content[]> {
  const query = id
    ? db.prepare(`${select} WHERE v.id=? LIMIT 1`).bind(id)
    : db.prepare(`${select} ORDER BY v.fetched_at DESC,v.id LIMIT 2000`);
  return (await query.all<CatalogRow>()).results.map(mapRow);
}
export function publicContent(v: Content) {
  const { embedding, embeddingModel, reading, ...safe } = v;
  return safe;
}
export async function upsert(db: D1Database, v: Content) {
  const now = new Date().toISOString();
  const stmts = [
    db
      .prepare(
        `INSERT INTO creators(id,provider,name,subscribers,refreshed_at) VALUES(?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name,subscribers=COALESCE(excluded.subscribers,creators.subscribers),refreshed_at=excluded.refreshed_at`,
      )
      .bind(v.creatorId, v.provider, v.creator, v.subscribers, now),
    db
      .prepare(
        `INSERT INTO videos(id,provider,external_id,url,title,description,creator_id,thumbnail,published_at,duration,depth,format,summary,estimates,prerequisites,fetched_at,content_kind,source_label) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET provider=excluded.provider,content_kind=excluded.content_kind,source_label=excluded.source_label,creator_id=excluded.creator_id,title=excluded.title,description=excluded.description,thumbnail=excluded.thumbnail,published_at=COALESCE(excluded.published_at,videos.published_at),duration=COALESCE(excluded.duration,videos.duration),depth=excluded.depth,format=excluded.format,summary=excluded.summary,estimates=excluded.estimates,fetched_at=excluded.fetched_at`,
      )
      .bind(
        v.id,
        v.provider,
        v.externalId,
        v.url,
        v.title,
        v.description,
        v.creatorId,
        v.thumbnail,
        v.publishedAt,
        v.duration,
        v.depth,
        v.format,
        v.summary,
        JSON.stringify(v.estimates),
        JSON.stringify(v.prerequisites),
        now,
        v.kind ?? 'video',
        v.sourceLabel ?? (v.provider === 'youtube' ? 'YouTube' : v.provider),
      ),
    db.prepare('DELETE FROM video_topics WHERE video_id=?').bind(v.id),
    db.prepare('DELETE FROM video_concepts WHERE video_id=?').bind(v.id),
  ];
  if (v.reading && v.kind === 'article')
    stmts.push(
      db
        .prepare(
          'INSERT INTO article_documents(content_id,body,truncated) VALUES(?,?,?) ON CONFLICT(content_id) DO UPDATE SET body=excluded.body,truncated=excluded.truncated',
        )
        .bind(v.id, v.reading.text, Number(v.reading.truncated)),
    );
  for (const t of v.topics) {
    const id = t.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    stmts.push(
      db.prepare('INSERT OR IGNORE INTO topics(id,name) VALUES(?,?)').bind(id, t),
      db
        .prepare(
          'INSERT OR IGNORE INTO video_topics(video_id,topic_id) SELECT ?,id FROM topics WHERE name=?',
        )
        .bind(v.id, t),
    );
  }
  for (const concept of v.concepts)
    stmts.push(
      db
        .prepare(
          'INSERT OR IGNORE INTO video_concepts(video_id,concept_id) SELECT ?,id FROM concepts WHERE id=?',
        )
        .bind(v.id, concept),
    );
  for (const e of v.provenance)
    stmts.push(
      db
        .prepare(
          'INSERT INTO provenance VALUES(?,?,?,?) ON CONFLICT(video_id,source,url) DO UPDATE SET observed_at=excluded.observed_at',
        )
        .bind(v.id, e.source, e.url, e.observedAt),
    );
  for (const e of v.evidence)
    stmts.push(
      db
        .prepare(
          'INSERT INTO community_endorsements VALUES(?,?,?,?,?) ON CONFLICT(video_id,url) DO UPDATE SET points=excluded.points,observed_at=excluded.observed_at',
        )
        .bind(v.id, e.source, e.url, e.points ?? null, e.observedAt),
    );
  stmts.push(
    db
      .prepare(
        `INSERT INTO enrichment_jobs(id,video_id,status,updated_at) VALUES(?,?,'pending',?) ON CONFLICT(id) DO UPDATE SET status='pending',attempts=0,error=NULL,updated_at=excluded.updated_at`,
      )
      .bind(v.id, v.id, now),
  );
  await db.batch(stmts);
}

export async function catalogByIds(db: D1Database, ids: string[]): Promise<Content[]> {
  const result: Content[] = [];
  const unique = [...new Set(ids)].slice(0, 1000);
  for (let start = 0; start < unique.length; start += 80) {
    const chunk = unique.slice(start, start + 80);
    const rows = await db
      .prepare(`${select} WHERE v.id IN (${chunk.map(() => '?').join(',')})`)
      .bind(...chunk)
      .all<CatalogRow>();
    result.push(...rows.results.map(mapRow));
  }
  return result;
}

export async function articleDocument(db: D1Database, id: string): Promise<ArticleReading | null> {
  const row = await db
    .prepare('SELECT body,truncated FROM article_documents WHERE content_id=?')
    .bind(id)
    .first<{ body: string; truncated: number }>();
  return row ? { text: row.body, truncated: Boolean(row.truncated) } : null;
}
