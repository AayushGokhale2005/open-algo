import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  duration,
  enrich,
  fetchJSON,
  videoId,
  NoTranscriptProvider,
  YouTubeProvider,
  HackerTubeProvider,
  HackerNewsProvider,
} from '../src/providers';
import { fixture } from './fixtures';
afterEach(() => vi.unstubAllGlobals());
describe('safe source adapters', () => {
  it('accepts only stable YouTube IDs and approved hosts', () => {
    expect(videoId('https://youtu.be/abcdefghijk?t=3')).toBe('abcdefghijk');
    expect(videoId('https://www.youtube.com/watch?v=abcdefghijk')).toBe('abcdefghijk');
    expect(videoId('https://youtube.com.evil.test/watch?v=abcdefghijk')).toBeNull();
    expect(videoId('javascript:alert(1)')).toBeNull();
  });
  it('parses ISO duration without filling missing metadata', () => {
    expect(duration('PT1H2M3S')).toBe(3723);
    expect(duration('P1DT2H')).toBe(93600);
    expect(duration('unavailable')).toBeNull();
  });
  it('labels heuristic assessments and preserves unknowns', () => {
    const v = enrich(
      fixture(1, {
        title: 'Advanced transformers research',
        description: '',
        estimates: [],
        depth: null,
      }),
    );
    expect(v.topics).toContain('Transformers');
    expect(v.estimates).toContain('Difficulty: keyword heuristic estimate');
    expect(
      enrich(fixture(1, { title: 'Untitled', description: '', depth: null })).depth,
    ).toBeNull();
  });
  it('metadata-only transcript provider never scrapes', async () =>
    expect(await new NoTranscriptProvider().fetch()).toBeNull());
  it('bounds upstream retries and handles source errors', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response('{}', { status: 503 }));
    vi.stubGlobal('fetch', fetchMock);
    await expect(fetchJSON('https://example.org')).rejects.toThrow('rate limited');
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });
  it('does not retry unauthorized API calls', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response('{}', { status: 403 }));
    vi.stubGlobal('fetch', fetchMock);
    await expect(fetchJSON('https://example.org')).rejects.toThrow('403');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe('real adapter contracts with mocked upstream APIs', () => {
  it('fetches and deduplicates actual metadata shape without inventing missing fields', async () => {
    const mock = vi.fn().mockResolvedValue(
      Response.json({
        title: 'Test upstream title',
        author_name: 'Verified upstream creator',
        author_url: 'https://www.youtube.com/@test-creator',
        thumbnail_url: 'https://i.ytimg.com/vi/abcdefghijk/hqdefault.jpg',
      }),
    );
    vi.stubGlobal('fetch', mock);
    const records = await new YouTubeProvider(undefined).fetchRecords([
      'abcdefghijk',
      'https://youtu.be/abcdefghijk',
    ]);
    expect(mock).toHaveBeenCalledTimes(1);
    expect(records).toHaveLength(1);
    expect(records[0]).toMatchObject({
      title: 'Test upstream title',
      duration: null,
      subscribers: null,
      publishedAt: null,
    });
    expect(records[0].provenance[0].source).toContain('oEmbed');
    expect(records[0].evidence).toEqual([]);
  });
  it('uses official rich metadata and public channel-size data when configured', async () => {
    const mock = vi
      .fn()
      .mockResolvedValueOnce(
        Response.json({
          items: [
            {
              id: 'abcdefghijk',
              snippet: {
                title: 'Advanced systems lecture',
                description: 'A provider description.',
                channelId: 'verified-channel',
                channelTitle: 'Real channel',
                publishedAt: '2024-03-01T00:00:00Z',
              },
              contentDetails: { duration: 'PT45M' },
            },
          ],
        }),
      )
      .mockResolvedValueOnce(
        Response.json({
          items: [
            {
              id: 'verified-channel',
              statistics: { subscriberCount: '1234', hiddenSubscriberCount: false },
            },
          ],
        }),
      );
    vi.stubGlobal('fetch', mock);
    const [record] = await new YouTubeProvider(undefined, 'test-key').fetchRecords(['abcdefghijk']);
    expect(record.duration).toBe(2700);
    expect(record.subscribers).toBe(1234);
    expect(record.provenance[0].source).toBe('YouTube Data API v3');
    expect(mock.mock.calls[0][0]).toContain('www.googleapis.com/youtube/v3/videos');
  });
  it('requires declared dataset provenance and verifies records through YouTube', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        Response.json({
          title: 'Dataset video',
          author_name: 'Upstream channel',
          author_url: 'https://www.youtube.com/@channel',
        }),
      ),
    );
    const provider = new HackerTubeProvider(new YouTubeProvider(undefined));
    await expect(provider.fetchRecords({ records: [{ url: 'abcdefghijk' }] })).rejects.toThrow();
    const [record] = await provider.fetchRecords({
      sourceUrl: 'https://example.org/public-dataset',
      license: 'Test permission declaration',
      records: [{ url: 'abcdefghijk' }],
    });
    expect(record.provenance).toHaveLength(2);
    expect(record.provenance[1].url).toBe('https://example.org/public-dataset');
    expect(record.evidence).toEqual([]);
  });
});

it('extracts only supported HN video submissions and retains source evidence', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      if (url.endsWith('topstories.json')) return Response.json([11, 22]);
      if (url.endsWith('/11.json'))
        return Response.json({ id: 11, url: 'https://youtu.be/abcdefghijk', score: 12 });
      if (url.endsWith('/22.json'))
        return Response.json({ id: 22, url: 'https://example.org/not-a-video', score: 999 });
      return Response.json({
        title: 'HN linked video',
        author_name: 'Upstream creator',
        author_url: 'https://www.youtube.com/@creator',
      });
    }),
  );
  const records = await new HackerNewsProvider(
    undefined,
    new YouTubeProvider(undefined),
  ).fetchRecords(2);
  expect(records).toHaveLength(1);
  expect(records[0].evidence).toMatchObject([
    {
      source: 'Hacker News submission',
      url: 'https://news.ycombinator.com/item?id=11',
      points: 12,
    },
  ]);
});
