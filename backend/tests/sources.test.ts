import { articleText, courseText } from '../src/publisher-text';
import { describe, it, expect, vi, afterEach } from 'vitest';
import {
  sources,
  parseYouTubeFeed,
  parseRSS,
  parseXML,
  plainText,
  loadSource,
} from '../src/sources';
const khan = sources.find((s) => s.id === 'khan-videos')!;
const substack = sources.find((s) => s.id === 'substack-one-useful-thing')!;
const videoXML = `<?xml version="1.0"?><feed xmlns:yt="http://www.youtube.com/xml/schemas/2015" xmlns:media="http://search.yahoo.com/mrss/" xmlns="http://www.w3.org/2005/Atom"><title>Khan Academy</title><entry><yt:videoId>abcdefghijk</yt:videoId><yt:channelId>verified-channel</yt:channelId><title>Introduction to algebra</title><author><name>Khan Academy</name></author><published>2026-10-01T12:00:00Z</published><media:group><media:description>A real provider metadata shape about mathematics.</media:description></media:group></entry><entry><yt:videoId>invalid</yt:videoId><title>Rejected</title></entry></feed>`;
const articleXML = `<?xml version="1.0"?><rss version="2.0" xmlns:dc="http://purl.org/dc/elements/1.1/"><channel><title>One Useful Thing</title><item><title>Learning with AI</title><link>https://www.oneusefulthing.org/p/test</link><description><![CDATA[<p>Public excerpt <strong>only</strong>.</p>]]></description><dc:creator>Publisher author</dc:creator><pubDate>Thu, 01 Oct 2026 12:00:00 GMT</pubDate></item><item><title>Unsafe link</title><link>https://evil.test/article</link></item></channel></rss>`;
afterEach(() => vi.unstubAllGlobals());
describe('multi-source publisher records', () => {
  it('identifies the requested platforms and content types', () => {
    expect(sources.some((s) => s.provider === 'khan-academy')).toBe(true);
    expect(sources.some((s) => s.provider === 'mit-ocw' && s.kind === 'course')).toBe(true);
    expect(sources.some((s) => s.provider === 'substack' && s.kind === 'article')).toBe(true);
    expect(new Set(sources.map((s) => s.provider)).size).toBeGreaterThanOrEqual(6);
  });
  it('parses actual video feed fields and never invents durations or subscribers', () => {
    const items = parseYouTubeFeed(khan, videoXML);
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({
      id: 'youtube:abcdefghijk',
      provider: 'khan-academy',
      kind: 'video',
      publishedAt: '2026-10-01T12:00:00.000Z',
      duration: null,
      subscribers: null,
    });
    expect(items[0].topics).toContain('Mathematics');
    expect(items[0].evidence).toEqual([]);
  });
  it('keeps public Substack excerpts, authors, provenance and stable article IDs', async () => {
    const [article] = await parseRSS(substack, articleXML);
    const repeated = await parseRSS(substack, articleXML);
    expect(article.kind).toBe('article');
    expect(article.provider).toBe('substack');
    expect(article.description).toBe('Public excerpt only .');
    expect(article.creator).toBe('Publisher author');
    expect(article.id).toBe(repeated[0].id);
    expect(article.provenance[0].url).toBe(substack.url);
    expect(repeated).toHaveLength(1);
  });
  it('decodes publisher punctuation without rendering markup', () => {
    expect(plainText('<p>I&#8217;ve learned &amp; read &mdash; safely.</p>')).toBe(
      'I’ve learned & read — safely.',
    );
  });
  it('normalizes native course Markdown before excerpt truncation', () => {
    expect(
      courseText(
        '_6.0001 Introduction_ follows **basics**, then [6.0002](https://ocw.mit.edu/courses/example/).',
      ),
    ).toBe('6.0001 Introduction follows basics, then 6.0002.');
  });
  it('keeps public article paragraphs while discarding active markup and bounding storage', () => {
    expect(articleText('<p>First &amp; clear.</p><script>alert(1)</script><p>Second.</p>')).toEqual(
      { text: 'First & clear.\n\nSecond.', truncated: false },
    );
    expect(articleText('x'.repeat(100001))).toEqual({ text: 'x'.repeat(100000), truncated: true });
  });
  it('uses public RSS content for in-app reading and images for previews', async () => {
    const xml = articleXML.replace(
      '<description>',
      '<content:encoded><![CDATA[<p>Full public paragraph.</p><p>Another paragraph.</p><img src="https://substackcdn.com/image/test.jpg"/>]]></content:encoded><description>',
    );
    const [article] = await parseRSS(substack, xml);
    expect(article.reading?.text).toBe('Full public paragraph.\n\nAnother paragraph.');
    expect(article.thumbnail).toBe('https://substackcdn.com/image/test.jpg');
  });
  it('rejects XML entity declarations instead of resolving them', () => {
    expect(() => parseXML('<!DOCTYPE foo [<!ENTITY a "secret">]><foo>&a;</foo>')).toThrow();
    expect(() => parseXML('<feed>')).toThrow();
  });
  it('uses the Workers-compatible manual redirect mode and performs no unrestricted redirect fetch', async () => {
    const fetcher = vi.fn().mockResolvedValue(new Response(videoXML));
    vi.stubGlobal('fetch', fetcher);
    expect(await loadSource(khan)).toHaveLength(1);
    expect(fetcher.mock.calls[0][1].redirect).toBe('manual');
  });
  it('fails closed on unavailable feeds and never substitutes canned recommendations', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('Unavailable', { status: 404 })));
    await expect(loadSource(khan)).rejects.toThrow('404');
  });
});
