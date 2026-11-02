import { XMLParser, XMLValidator } from 'fast-xml-parser';
import { z } from 'zod';
import { decodeHTML } from 'entities';
import { articleText, courseText } from './publisher-text';
import { enrich, fetchJSON, SourceError } from './providers';
import type { Content, ContentKind } from './schema';

export type SourceDefinition = {
  id: string;
  name: string;
  provider: string;
  kind: ContentKind;
  url: string;
  type: 'youtube-feed' | 'rss' | 'mit-courses' | 'arxiv' | 'github' | 'youtube-search';
  topics: string[];
};
// Source endpoints, not canned recommendations. Titles and records are fetched from publishers.
export const sources: SourceDefinition[] = [
  ...[
    ['cs', 'Computer Science', 'computer science algorithms lecture'],
    ['ai', 'Machine Learning', 'machine learning artificial intelligence lecture'],
    ['math', 'Mathematics', 'mathematics calculus linear algebra explanation'],
    ['physics', 'Physics', 'physics university lecture explanation'],
    ['engineering', 'Engineering', 'engineering systems design explanation'],
    ['economics', 'Economics', 'economics university lecture'],
    ['philosophy', 'Philosophy', 'philosophy university lecture'],
    ['history', 'History', 'history documentary lecture'],
    ['biology', 'Biology', 'biology neuroscience university lecture'],
    ['astronomy', 'Astronomy', 'astronomy astrophysics explanation'],
    ['literature', 'Literature', 'literature humanities university lecture'],
    ['systems', 'Systems Programming', 'operating systems databases programming lecture'],
  ].map(([slug, topic, query]): SourceDefinition => ({
    id: `youtube-search-${slug}`,
    name: `YouTube discovery · ${topic}`,
    provider: 'youtube',
    kind: 'video',
    type: 'youtube-search',
    url: `https://www.googleapis.com/youtube/v3/search?q=${encodeURIComponent(query)}`,
    topics: [topic],
  })),
  {
    id: 'khan-videos',
    name: 'Khan Academy',
    provider: 'khan-academy',
    kind: 'video',
    type: 'youtube-feed',
    url: 'https://www.youtube.com/feeds/videos.xml?channel_id=UC4a-Gbdw7vOaccHmFo40b9g',
    topics: ['Mathematics', 'Physics', 'Economics'],
  },
  {
    id: 'mit-courses',
    name: 'MIT OpenCourseWare',
    provider: 'mit-ocw',
    kind: 'course',
    type: 'mit-courses',
    url: 'https://ocw.mit.edu/sitemap.xml',
    topics: ['Computer Science', 'Mathematics', 'Engineering', 'Physics'],
  },
  {
    id: 'substack-one-useful-thing',
    name: 'Substack · One Useful Thing',
    provider: 'substack',
    kind: 'article',
    type: 'rss',
    url: 'https://www.oneusefulthing.org/feed',
    topics: ['Machine Learning'],
  },
  {
    id: 'mit-videos',
    name: 'MIT OpenCourseWare',
    provider: 'mit-ocw',
    kind: 'video',
    type: 'youtube-feed',
    url: 'https://www.youtube.com/feeds/videos.xml?channel_id=UCEBb1b_L6zDS3xTUrIALZOw',
    topics: ['Mathematics', 'Physics', 'Computer Science'],
  },
  {
    id: 'substack-interconnects',
    name: 'Substack · Interconnects',
    provider: 'substack',
    kind: 'article',
    type: 'rss',
    url: 'https://www.interconnects.ai/feed',
    topics: ['Machine Learning'],
  },
  {
    id: 'substack-construction-physics',
    name: 'Substack · Construction Physics',
    provider: 'substack',
    kind: 'article',
    type: 'rss',
    url: 'https://www.construction-physics.com/feed',
    topics: ['Engineering', 'Physics'],
  },
  {
    id: 'substack-experimental-history',
    name: 'Substack · Experimental History',
    provider: 'substack',
    kind: 'article',
    type: 'rss',
    url: 'https://www.experimental-history.com/feed',
    topics: ['Philosophy', 'History'],
  },
  {
    id: 'arxiv-ai',
    name: 'arXiv',
    provider: 'arxiv',
    kind: 'paper',
    type: 'arxiv',
    url: 'https://export.arxiv.org/api/query?search_query=cat:cs.AI+OR+cat:cs.LG&max_results=15&sortBy=submittedDate&sortOrder=descending',
    topics: ['Machine Learning', 'Computer Science'],
  },
  {
    id: '3blue1brown',
    name: 'YouTube · 3Blue1Brown',
    provider: 'youtube',
    kind: 'video',
    type: 'youtube-feed',
    url: 'https://www.youtube.com/feeds/videos.xml?channel_id=UCYO_jab_esuFRV4b17AJtAw',
    topics: ['Mathematics', 'Machine Learning'],
  },
  {
    id: 'khan-articles',
    name: 'Khan Academy Blog',
    provider: 'khan-academy',
    kind: 'article',
    type: 'rss',
    url: 'https://blog.khanacademy.org/feed/',
    topics: ['Mathematics', 'Computer Science'],
  },
  {
    id: 'github-ml',
    name: 'GitHub',
    provider: 'github',
    kind: 'repository',
    type: 'github',
    url: 'https://api.github.com/search/repositories?q=topic:machine-learning&sort=stars&per_page=15',
    topics: ['Machine Learning', 'Computer Science'],
  },
  {
    id: 'computerphile',
    name: 'YouTube · Computerphile',
    provider: 'youtube',
    kind: 'video',
    type: 'youtube-feed',
    url: 'https://www.youtube.com/feeds/videos.xml?channel_id=UC9-y-6csu5WGm29I7JiwpnA',
    topics: ['Computer Science', 'Systems Programming'],
  },
  {
    id: 'crashcourse',
    name: 'YouTube · CrashCourse',
    provider: 'youtube',
    kind: 'video',
    type: 'youtube-feed',
    url: 'https://www.youtube.com/feeds/videos.xml?channel_id=UCX6b17PVsYBQ0ip5gyeme-Q',
    topics: ['History', 'Philosophy', 'Economics'],
  },
  {
    id: 'veritasium',
    name: 'YouTube · Veritasium',
    provider: 'youtube',
    kind: 'video',
    type: 'youtube-feed',
    url: 'https://www.youtube.com/feeds/videos.xml?channel_id=UCHnyfMqiRRG1u-2MsSQLbXA',
    topics: ['Physics', 'Engineering'],
  },
  {
    id: 'yale-courses',
    name: 'YaleCourses',
    provider: 'youtube',
    kind: 'video',
    type: 'youtube-feed',
    url: 'https://www.youtube.com/feeds/videos.xml?channel_id=UC4EY_qnSeAP1xGsh61eOoJA',
    topics: ['History', 'Philosophy'],
  },
];
const list = <T>(value: T | T[] | undefined): T[] =>
  value === undefined ? [] : Array.isArray(value) ? value : [value];
const string = (value: unknown) =>
  typeof value === 'string' ? value : typeof value === 'number' ? String(value) : '';
export const plainText = (value: unknown) =>
  decodeHTML(string(value).replace(/<[^>]*>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
const date = (value: unknown) => {
  const parsed = Date.parse(string(value));
  return Number.isFinite(parsed) ? new Date(parsed).toISOString() : null;
};
function record(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}
export function parseXML(xml: string): Record<string, unknown> {
  if (/<!DOCTYPE|<!ENTITY/i.test(xml) || XMLValidator.validate(xml) !== true)
    throw new SourceError('Invalid or unsupported publisher feed.');
  return record(
    new XMLParser({ ignoreAttributes: false, parseTagValue: false, trimValues: true }).parse(xml),
  );
}
async function textResponse(url: string): Promise<string> {
  // Only registered, fixed publisher endpoints (or validated MIT data.json URLs) reach this function.
  const response = await fetch(url, {
    headers: {
      Accept: 'application/atom+xml, application/rss+xml, application/xml, text/xml',
      'User-Agent': 'OpenAlgo/1.0 (+public learning discovery)',
    },
    signal: AbortSignal.timeout(12000),
    redirect: 'manual',
  });
  if (!response.ok) {
    await response.body?.cancel();
    throw new SourceError(`Publisher returned HTTP ${response.status}.`);
  }
  if (!response.body) throw new SourceError('Publisher returned no body.');
  const reader = response.body.getReader();
  let bytes = 0;
  const chunks: Uint8Array[] = [];
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    bytes += value.length;
    if (bytes > 2_000_000) {
      await reader.cancel();
      throw new SourceError('Publisher feed exceeds 2 MB.');
    }
    chunks.push(value);
  }
  const buffer = new Uint8Array(bytes);
  let start = 0;
  for (const chunk of chunks) {
    buffer.set(chunk, start);
    start += chunk.length;
  }
  return new TextDecoder().decode(buffer);
}
function canonical(raw: unknown, hosts: string[]): string | null {
  try {
    const u = new URL(string(raw));
    return u.protocol === 'https:' && hosts.includes(u.hostname) ? u.href : null;
  } catch {
    return null;
  }
}
async function identifier(value: string) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return [...new Uint8Array(bytes)]
    .slice(0, 12)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}
function base(
  source: SourceDefinition,
  externalId: string,
  url: string,
  title: string,
  creator: string,
  description: string,
  publishedAt: string | null,
  thumbnail: string | null,
): Content {
  return enrich({
    id: `${source.provider}:${externalId}`,
    provider: source.provider,
    kind: source.kind,
    sourceLabel: source.name,
    externalId,
    url,
    title,
    description: description.slice(0, 6000),
    creatorId: `${source.provider}:${creator}`,
    creator,
    thumbnail,
    publishedAt,
    duration: null,
    subscribers: null,
    topics: [],
    depth: null,
    format:
      source.kind === 'article'
        ? 'Article'
        : source.kind === 'paper'
          ? 'Research paper'
          : source.kind === 'repository'
            ? 'Repository'
            : source.kind === 'course'
              ? 'Course'
              : null,
    summary: null,
    concepts: [],
    prerequisites: [],
    estimates: [],
    evidence: [],
    provenance: [
      {
        source: `${source.name} · public ${source.type === 'rss' ? 'publisher RSS' : source.type === 'mit-courses' ? 'course metadata' : 'feed/API'} metadata`,
        url: source.url,
        observedAt: new Date().toISOString(),
      },
    ],
  });
}
export function parseYouTubeFeed(source: SourceDefinition, xml: string): Content[] {
  const feed = record(parseXML(xml).feed),
    records: Content[] = [];
  for (const raw of list(feed.entry).slice(0, 15)) {
    const entry = record(raw),
      id = string(entry['yt:videoId']);
    if (!/^[\w-]{11}$/.test(id)) continue;
    const media = record(entry['media:group']),
      title = plainText(entry.title),
      creator = plainText(record(entry.author).name) || plainText(feed.title);
    if (!title || !creator) continue;
    const item = base(
      source,
      id,
      `https://www.youtube.com/watch?v=${id}`,
      title,
      creator,
      plainText(media['media:description']),
      date(entry.published),
      `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
    );
    // Stable video identity across publisher labels and the original YouTube adapter.
    item.id = `youtube:${id}`;
    item.creatorId = `youtube:${string(entry['yt:channelId'])}`;
    records.push(item);
  }
  return records;
}
export async function parseRSS(source: SourceDefinition, xml: string): Promise<Content[]> {
  const root = parseXML(xml),
    channel = record(record(root.rss).channel),
    feed = Object.keys(channel).length ? channel : record(root.feed),
    records: Content[] = [];
  const host = new URL(source.url).hostname;
  for (const raw of list(feed.item ?? feed.entry).slice(0, 15)) {
    const item = record(raw);
    let link = item.link;
    if (typeof link !== 'string') {
      const alternative =
        list(link)
          .map(record)
          .find((l) => l['@_rel'] === 'alternate') ?? record(list(link)[0]);
      link = alternative['@_href'];
    }
    const url = canonical(link, [
      host,
      host.replace(/^www\./, ''),
      `www.${host.replace(/^www\./, '')}`,
    ]);
    const title = plainText(item.title);
    if (!url || !title) continue;
    // Only publisher-supplied public RSS text, never fetched paywalled article bodies.
    const description = plainText(item.description ?? item.summary).slice(0, 800),
      creator =
        plainText(item['dc:creator'] ?? record(item.author).name) ||
        plainText(feed.title) ||
        source.name;
    const enclosure = record(item.enclosure),
      image = record(item['media:thumbnail']);
    const body = string(
      item['content:encoded'] ??
        record(item.content)['#text'] ??
        item.content ??
        item.description ??
        item.summary,
    );
    const inlineImage = body.match(/<img\b[^>]*\bsrc=["']([^"']+)["']/i)?.[1];
    const thumb = canonical(
      image['@_url'] ??
        inlineImage ??
        (string(enclosure['@_type']).startsWith('image/') ? enclosure['@_url'] : null),
      ['substackcdn.com', 'substack-post-media.s3.amazonaws.com', 'cdn.kastatic.org', host],
    );
    const article = base(
      source,
      await identifier(url),
      url,
      title,
      creator,
      description,
      date(item.pubDate ?? item.published ?? item.updated),
      thumb,
    );
    article.reading = articleText(body);
    records.push(article);
  }
  return records;
}
async function mitCourses(source: SourceDefinition): Promise<Content[]> {
  const index = record(parseXML(await textResponse(source.url)).sitemapindex);
  const roots = list(index.sitemap)
    .map(record)
    .map((item) => canonical(item.loc, ['ocw.mit.edu']))
    .filter((url): url is string =>
      Boolean(url && /^https:\/\/ocw\.mit\.edu\/courses\/[a-z0-9-]+\/sitemap\.xml$/.test(url)),
    );
  // Sample across departments, not the first dozen alphabetically adjacent courses.
  const selected: string[] = [];
  for (const department of ['6', '18', '8', '2', '14', '24', '21', '10'])
    selected.push(
      ...roots.filter((url) => new RegExp(`/courses/${department}-`).test(url)).slice(0, 2),
    );
  const records: Content[] = [];
  for (let i = 0; i < selected.length; i += 3) {
    const batch = await Promise.allSettled(
      selected.slice(i, i + 3).map(async (sitemap) => {
        const url = sitemap.replace(/sitemap\.xml$/, ''),
          metadata = mitSchema.parse(await fetchJSON(`${url}data.json`));
        const item = base(
          source,
          metadata.site_uid,
          url,
          metadata.course_title,
          'MIT OpenCourseWare',
          courseText(metadata.course_description).slice(0, 800),
          null,
          metadata.image_src
            ? canonical(new URL(metadata.image_src, 'https://ocw.mit.edu').href, ['ocw.mit.edu'])
            : null,
        );
        item.format = 'Course';
        item.provenance.push({
          source: 'MIT OpenCourseWare metadata; see publisher for content and image license',
          url: `${url}data.json`,
          observedAt: new Date().toISOString(),
        });
        return item;
      }),
    );
    for (const result of batch) if (result.status === 'fulfilled') records.push(result.value);
  }
  if (!records.length) throw new SourceError('No MIT course metadata could be loaded.');
  return records;
}
const mitSchema = z.object({
  site_uid: z.string(),
  course_title: z.string(),
  course_description: z.string(),
  image_src: z.string().optional(),
});
async function arxiv(source: SourceDefinition) {
  const feed = record(parseXML(await textResponse(source.url)).feed),
    items: Content[] = [];
  for (const raw of list(feed.entry)) {
    const entry = record(raw);
    const rawId = string(entry.id).replace('http://', 'https://');
    const url = canonical(rawId, ['arxiv.org']);
    if (!url) continue;
    const id = new URL(url).pathname.replace(/^\/abs\//, '');
    const authors = list(entry.author)
      .map(record)
      .map((a) => plainText(a.name))
      .slice(0, 4)
      .join(', ');
    const item = base(
      source,
      id,
      url,
      plainText(entry.title),
      authors || 'arXiv authors',
      plainText(entry.summary).slice(0, 1200),
      date(entry.published),
      null,
    );
    item.depth = 0.9;
    item.format = 'Research paper';
    item.estimates.push('Difficulty: research-format estimate, not a verified assessment');
    items.push(item);
  }
  return items;
}
const repoSchema = z.object({
  items: z.array(
    z.object({
      id: z.number(),
      full_name: z.string(),
      html_url: z.url(),
      description: z.string().nullable(),
      created_at: z.string(),
      owner: z.object({ login: z.string() }),
    }),
  ),
});
export async function loadSource(source: SourceDefinition): Promise<Content[]> {
  if (source.type === 'youtube-search')
    throw new SourceError('YouTube API key is required for search discovery.');
  if (source.type === 'youtube-feed')
    return parseYouTubeFeed(source, await textResponse(source.url));
  if (source.type === 'rss') return parseRSS(source, await textResponse(source.url));
  if (source.type === 'mit-courses') return mitCourses(source);
  if (source.type === 'arxiv') return arxiv(source);
  const data = repoSchema.parse(await fetchJSON(source.url));
  return data.items.flatMap((repo) => {
    const url = canonical(repo.html_url, ['github.com']);
    return url
      ? [
          base(
            source,
            String(repo.id),
            url,
            repo.full_name,
            repo.owner.login,
            repo.description ?? '',
            date(repo.created_at),
            null,
          ),
        ]
      : [];
  });
}
