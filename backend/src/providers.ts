import { z } from 'zod';
import type { Content } from './schema';
import { upsert } from './catalog';
export class SourceError extends Error {
  constructor(
    message: string,
    public status = 502,
  ) {
    super(message);
  }
}
export const videoId = (input: string): string | null => {
  if (/^[\w-]{11}$/.test(input)) return input;
  try {
    const u = new URL(input);
    if (!['https:', 'http:'].includes(u.protocol)) return null;
    const host = u.hostname.toLowerCase();
    const id =
      host === 'youtu.be'
        ? u.pathname.slice(1).split('/')[0]
        : ['youtube.com', 'www.youtube.com', 'm.youtube.com'].includes(host)
          ? (u.searchParams.get('v') ?? u.pathname.match(/^\/(?:embed|shorts)\/([\w-]{11})/)?.[1])
          : null;
    return id && /^[\w-]{11}$/.test(id) ? id : null;
  } catch {
    return null;
  }
};
export interface VideoSourceProvider {
  name: string;
  fetchRecords(input: unknown): Promise<Content[]>;
}
export interface TranscriptProvider {
  name: string;
  fetch(video: Content): Promise<{ text: string; sourceUrl: string; permission: string } | null>;
}
export class NoTranscriptProvider implements TranscriptProvider {
  name = 'metadata-only';
  async fetch() {
    return null;
  }
}
export async function fetchJSON(url: string, db?: D1Database): Promise<unknown> {
  // Only callers construct URLs from fixed official endpoints; no user-supplied fetch target.
  const key = url.replace(/([?&])key=[^&]+/, '$1key=redacted');
  if (db) {
    const cached = await db
      .prepare('SELECT payload FROM source_cache WHERE cache_key=? AND expires_at>?')
      .bind(key, Date.now())
      .first<{ payload: string }>();
    if (cached) return JSON.parse(cached.payload);
  }
  for (let attempt = 0; attempt < 3; attempt++) {
    let response: Response;
    try {
      response = await fetch(url, {
        signal: AbortSignal.timeout(10000),
        headers: { Accept: 'application/json', 'User-Agent': 'OpenAlgo/1.0' },
      });
    } catch {
      if (attempt < 2) continue;
      throw new SourceError('Source timed out. Retry later.');
    }
    if (response.status === 429 || response.status >= 500) {
      await response.body?.cancel();
      if (attempt < 2) {
        await new Promise((r) => setTimeout(r, 150 * (attempt + 1)));
        continue;
      }
      throw new SourceError('Source is temporarily unavailable or rate limited.');
    }
    if (!response.ok) {
      await response.body?.cancel();
      throw new SourceError(
        `Source returned HTTP ${response.status}. Check credentials, quota and video availability.`,
        response.status === 403 ? 503 : 502,
      );
    }
    const reader = response.body?.getReader();
    if (!reader) throw new SourceError('Source returned no body.');
    let size = 0;
    const chunks: Uint8Array[] = [];
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 2_000_000) {
        await reader.cancel();
        throw new SourceError('Source response exceeds the 2 MB limit.');
      }
      chunks.push(value);
    }
    const data = JSON.parse(new TextDecoder().decode(concat(chunks, size))) as unknown;
    if (db)
      await db
        .prepare(
          'INSERT INTO source_cache VALUES(?,?,?) ON CONFLICT(cache_key) DO UPDATE SET payload=excluded.payload,expires_at=excluded.expires_at',
        )
        .bind(key, JSON.stringify(data), Date.now() + 3600_000)
        .run();
    return data;
  }
  throw new SourceError('Source unavailable.');
}
function concat(chunks: Uint8Array[], size: number) {
  const all = new Uint8Array(size);
  let offset = 0;
  for (const c of chunks) {
    all.set(c, offset);
    offset += c.length;
  }
  return all;
}
const oembedSchema = z.object({
  title: z.string(),
  author_name: z.string(),
  author_url: z.string(),
  thumbnail_url: z.string().optional(),
});
function videoPublisher(channel: string) {
  if (channel === 'UC4a-Gbdw7vOaccHmFo40b9g' || channel.toLowerCase() === '/@khanacademy')
    return { provider: 'khan-academy', sourceLabel: 'Khan Academy' };
  if (channel === 'UCEBb1b_L6zDS3xTUrIALZOw' || channel.toLowerCase() === '/@mitocw')
    return { provider: 'mit-ocw', sourceLabel: 'MIT OpenCourseWare' };
  return { provider: 'youtube', sourceLabel: 'YouTube' };
}
export class YouTubeProvider implements VideoSourceProvider {
  name = 'YouTube';
  constructor(
    private db: D1Database | undefined,
    private key?: string,
  ) {}
  async fetchRecords(input: unknown): Promise<Content[]> {
    const ids = z
      .array(z.string().refine((s) => videoId(s) !== null))
      .max(25)
      .parse(input)
      .map((s) => videoId(s)!);
    const uniqueIds = [...new Set(ids)];
    const records: Content[] = [];
    const rich =
      this.key && uniqueIds.length
        ? youtubeSchema.parse(
            await fetchJSON(
              `https://www.googleapis.com/youtube/v3/videos?part=snippet,contentDetails,status&id=${uniqueIds.join(',')}&key=${encodeURIComponent(this.key)}`,
              this.db,
            ),
          ).items
        : [];
    const channelIds = [...new Set(rich.map((item) => item.snippet.channelId))];
    const channels =
      this.key && channelIds.length
        ? channelSchema.parse(
            await fetchJSON(
              `https://www.googleapis.com/youtube/v3/channels?part=statistics&id=${channelIds.join(',')}&key=${encodeURIComponent(this.key)}`,
              this.db,
            ),
          ).items
        : [];
    for (const id of uniqueIds) {
      if (this.key) {
        const item = rich.find((item) => item.id === id);
        if (!item) continue;
        const s = item.snippet;
        const channel = channels.find((channel) => channel.id === s.channelId);
        const subscribers = channel?.statistics.hiddenSubscriberCount
          ? null
          : channel?.statistics.subscriberCount === undefined
            ? null
            : Number(channel.statistics.subscriberCount);
        records.push(
          enrich({
            id: `youtube:${id}`,
            ...videoPublisher(s.channelId),
            externalId: id,
            url: `https://www.youtube.com/watch?v=${id}`,
            title: s.title,
            description: s.description,
            creatorId: `youtube:${s.channelId}`,
            creator: s.channelTitle,
            thumbnail: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
            publishedAt: s.publishedAt,
            duration: duration(item.contentDetails.duration),
            subscribers: Number.isFinite(subscribers) ? subscribers : null,
            topics: [],
            depth: null,
            format: null,
            summary: null,
            concepts: [],
            prerequisites: [],
            estimates: [],
            evidence: [],
            provenance: [
              {
                source: 'YouTube Data API v3',
                url: `https://www.youtube.com/watch?v=${id}`,
                observedAt: new Date().toISOString(),
              },
            ],
          }),
        );
      } else {
        const s = oembedSchema.parse(
          await fetchJSON(
            `https://www.youtube.com/oembed?url=https%3A%2F%2Fwww.youtube.com%2Fwatch%3Fv%3D${id}&format=json`,
            this.db,
          ),
        );
        const author = new URL(s.author_url);
        if (!['www.youtube.com', 'youtube.com'].includes(author.hostname))
          throw new SourceError('Unexpected YouTube creator URL.');
        records.push(
          enrich({
            id: `youtube:${id}`,
            ...videoPublisher(author.pathname),
            externalId: id,
            url: `https://www.youtube.com/watch?v=${id}`,
            title: s.title,
            description: '',
            creatorId: `youtube:${author.pathname}`,
            creator: s.author_name,
            thumbnail: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
            publishedAt: null,
            duration: null,
            subscribers: null,
            topics: [],
            depth: null,
            format: null,
            summary: null,
            concepts: [],
            prerequisites: [],
            estimates: [],
            evidence: [],
            provenance: [
              {
                source: 'YouTube oEmbed (limited metadata)',
                url: `https://www.youtube.com/watch?v=${id}`,
                observedAt: new Date().toISOString(),
              },
            ],
          }),
        );
      }
    }
    return records;
  }
}
const channelSchema = z.object({
  items: z.array(
    z.object({
      id: z.string(),
      statistics: z.object({
        subscriberCount: z.string().optional(),
        hiddenSubscriberCount: z.boolean().optional(),
      }),
    }),
  ),
});
const youtubeSchema = z.object({
  items: z.array(
    z.object({
      id: z.string(),
      snippet: z.object({
        title: z.string(),
        description: z.string(),
        channelId: z.string(),
        channelTitle: z.string(),
        publishedAt: z.string(),
      }),
      contentDetails: z.object({ duration: z.string() }),
    }),
  ),
});
export function duration(iso: string) {
  const m = iso.match(/^P(?:(\d+)D)?T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+(?:\.\d+)?)S)?$/);
  return m
    ? Math.round(
        Number(m[1] ?? 0) * 86400 +
          Number(m[2] ?? 0) * 3600 +
          Number(m[3] ?? 0) * 60 +
          Number(m[4] ?? 0),
      )
    : null;
}
const taxonomy: [string, string, RegExp][] = [
  [
    'Computer Science',
    'computer-science',
    /computer science|algorithms?|computation|programming|software|code\b/i,
  ],
  [
    'Systems Programming',
    'systems',
    /database|distributed|operating system|rust\b|kernel|storage|compiler/i,
  ],
  [
    'Machine Learning',
    'machine-learning',
    /machine learning|deep learning|artificial intelligence|\bAI\b|reinforcement/i,
  ],
  ['Neural Networks', 'neural-networks', /neural net|backprop|gradient descent/i],
  ['Attention', 'attention', /attention/i],
  ['Transformers', 'transformers', /transformer|large language|\bLLM\b|gpt/i],
  ['Mathematics', 'mathematics', /math|algebra|calculus|probability|geometry|statistics|theorem/i],
  ['Physics', 'physics', /physics|physical law|quantum|relativity|particle|cosmology/i],
  ['Engineering', 'engineering', /engineering|robot|circuit|mechanical|rocket|starship/i],
  ['History', 'history', /history|historical|ancient|civilization/i],
  ['Philosophy', 'philosophy', /philosophy|epistemology|ethics|consciousness/i],
  ['Economics', 'economics', /economics|economy|monetary|incentive/i],
];
export function enrich(v: Content): Content {
  const text = `${v.title} ${v.description}`;
  const matches = taxonomy.filter(([, , re]) => re.test(text));
  v.topics = matches.map(([name]) => name);
  v.concepts = matches.map(([, id]) => id);
  v.format = /lecture|course|seminar/i.test(text)
    ? 'Lecture'
    : /tutorial|build|from scratch/i.test(text)
      ? 'Tutorial'
      : /documentary/i.test(text)
        ? 'Documentary'
        : v.format;
  v.depth = /advanced|graduate|research|proof|paper/i.test(text)
    ? 0.85
    : /introduction|beginner|explained|basics|101/i.test(text)
      ? 0.25
      : null;
  if (v.topics.length) v.estimates.push('Topic classification: keyword heuristic');
  if (v.depth !== null) v.estimates.push('Difficulty: keyword heuristic estimate');
  if (v.format) v.estimates.push('Format: keyword heuristic estimate');
  return v;
}
const hnItem = z.object({
  id: z.number(),
  url: z.string().optional(),
  score: z.number().optional(),
  deleted: z.boolean().optional(),
  dead: z.boolean().optional(),
});
export class HackerNewsProvider implements VideoSourceProvider {
  name = 'Hacker News';
  constructor(
    private db: D1Database | undefined,
    private youtube: YouTubeProvider,
  ) {}
  async fetchRecords(input: unknown) {
    const limit = z.number().int().min(1).max(100).parse(input);
    const ids = z
      .array(z.number())
      .parse(await fetchJSON('https://hacker-news.firebaseio.com/v0/topstories.json', this.db))
      .slice(0, limit);
    const records: Content[] = [];
    // Batches bound network concurrency and API pressure.
    for (let start = 0; start < ids.length; start += 5) {
      const items = await Promise.all(
        ids
          .slice(start, start + 5)
          .map(async (id) =>
            hnItem.parse(
              await fetchJSON(`https://hacker-news.firebaseio.com/v0/item/${id}.json`, this.db),
            ),
          ),
      );
      for (const item of items) {
        if (item.dead || item.deleted || !item.url || !videoId(item.url)) continue;
        const videos = await this.youtube.fetchRecords([item.url]);
        for (const v of videos) {
          v.evidence.push({
            source: 'Hacker News submission',
            url: `https://news.ycombinator.com/item?id=${item.id}`,
            observedAt: new Date().toISOString(),
            points: item.score,
          });
          records.push(v);
        }
      }
    }
    return records;
  }
}
export const datasetSchema = z
  .object({
    sourceUrl: z.url().refine((x) => new URL(x).protocol === 'https:'),
    license: z.string().min(1).max(500),
    records: z.array(z.object({ url: z.string().max(500) }).strict()).max(25),
  })
  .strict();
// An explicit mapping boundary: public dataset schemas vary. Never assume a license.
export class HackerTubeProvider implements VideoSourceProvider {
  name = 'HackerTube dataset';
  constructor(private youtube: YouTubeProvider) {}
  async fetchRecords(input: unknown) {
    const d = datasetSchema.parse(input);
    const videos = await this.youtube.fetchRecords(d.records.map((r) => r.url));
    for (const v of videos)
      v.provenance.push({
        source: `HackerTube import; declared license: ${d.license}`,
        url: d.sourceUrl,
        observedAt: new Date().toISOString(),
      });
    return videos;
  }
}
export async function ingest(db: D1Database, provider: VideoSourceProvider, input: unknown) {
  const id = crypto.randomUUID(),
    now = new Date().toISOString();
  await db
    .prepare('INSERT INTO ingestion_runs(id,source,status,started_at) VALUES(?,?,?,?)')
    .bind(id, provider.name, 'running', now)
    .run();
  let imported = 0;
  try {
    const records = await provider.fetchRecords(input);
    for (const v of records) {
      await upsert(db, v);
      imported++;
    }
    await db
      .prepare('UPDATE ingestion_runs SET status=?,imported=?,completed_at=? WHERE id=?')
      .bind('complete', imported, new Date().toISOString(), id)
      .run();
    return { id, imported };
  } catch (error) {
    await db
      .prepare('UPDATE ingestion_runs SET status=?,imported=?,error=?,completed_at=? WHERE id=?')
      .bind(
        'failed',
        imported,
        error instanceof SourceError
          ? error.message
          : 'Source import failed validation or storage.',
        new Date().toISOString(),
        id,
      )
      .run();
    throw error;
  }
}
