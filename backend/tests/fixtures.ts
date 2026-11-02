// SYNTHETIC TEST FIXTURES. Never imported by production code or seed scripts.
import type { Content } from '../src/schema';
export const fixedNow = Date.parse('2026-11-01T12:00:00Z');
export function fixture(i: number, overrides: Partial<Content> = {}): Content {
  return {
    id: `test:${i}`,
    provider: 'test',
    externalId: String(i),
    url: `https://example.org/video/${i}`,
    title:
      i % 2 ? 'Advanced neural networks research lecture' : 'Introduction to mathematics explained',
    description: 'Test-only metadata. '.repeat(12),
    creatorId: `test-creator:${i % 4}`,
    creator: `Synthetic creator ${i % 4}`,
    thumbnail: null,
    publishedAt: `${2010 + (i % 17)}-01-01T00:00:00Z`,
    duration: [180, 600, 1800, 3600, 5400, 9000][i % 6],
    subscribers: [1000, 10000, 100000, 1000000, 10000000][i % 5],
    topics: i % 2 ? ['Machine Learning'] : ['Mathematics'],
    depth: [0.1, 0.35, 0.65, 0.95][i % 4],
    format: 'Lecture',
    summary: null,
    concepts: i % 2 ? ['neural-networks'] : ['mathematics'],
    prerequisites: [],
    estimates: ['Synthetic difficulty fixture'],
    evidence:
      i % 3
        ? [
            {
              source: 'Test community',
              url: `https://example.org/story/${i}`,
              observedAt: '2026-10-01T00:00:00Z',
            },
          ]
        : [],
    provenance: [
      {
        source: 'Test fixture',
        url: 'https://example.org/test',
        observedAt: '2026-10-01T00:00:00Z',
      },
    ],
    embedding: i % 2 ? [1, 0, 0] : [0, 1, 0],
    embeddingModel: 'test-model',
    ...overrides,
  };
}
export const fixtureCatalog = Array.from({ length: 24 }, (_, i) => fixture(i));
