import { describe, it, expect } from 'vitest';
import { applyFeedback, clamp, cosine, interestVector, rank, weights } from '../src/engine';
import { controlsSchema, profileSchema, recommendSchema, presets } from '../src/schema';
import { metrics, evaluate } from '../src/evaluation';
import { fixture, fixtureCatalog, fixedNow } from './fixtures';
const req = recommendSchema.parse({});
describe('normalized explainable ranking', () => {
  it('normalizes weights and all feature values', () => {
    for (const c of Object.values(presets)) {
      expect(Object.values(weights(c)).reduce((a, b) => a + b, 0)).toBeCloseTo(1);
      for (const r of rank(fixtureCatalog, { ...req, controls: c }, undefined, fixedNow)) {
        for (const f of Object.values(r.breakdown)) {
          expect(f.value).toBeGreaterThanOrEqual(0);
          expect(f.value).toBeLessThanOrEqual(1);
          expect(f.contribution).toBeCloseTo(f.value * f.weight);
        }
        expect(r.score).toBeCloseTo(
          Object.values(r.breakdown).reduce((s, f) => s + f.contribution, 0),
        );
      }
    }
  });
  it('has finite neutral values for missing metadata', () => {
    const row = rank(
      [
        fixture(1, {
          duration: null,
          depth: null,
          subscribers: null,
          publishedAt: null,
          embedding: undefined,
        }),
      ],
      req,
      undefined,
      fixedNow,
    )[0];
    for (const key of ['duration', 'depth', 'creators', 'recency'] as const)
      expect(row.breakdown[key].value).toBe(0.5);
    expect(row.uncertainty).toContain('Semantic embedding unavailable');
  });
  it('clamps nonfinite and out of range values', () => {
    expect(clamp(NaN)).toBe(0.5);
    expect(clamp(-2)).toBe(0);
    expect(clamp(10)).toBe(1);
  });
  it('is deterministic at a fixed timestamp including exploration', () => {
    const r = {
      ...req,
      profile: profileSchema.parse({ topics: { Mathematics: 0.8 } }),
      controls: presets['Surprise Me'],
    };
    expect(rank(fixtureCatalog, r, undefined, fixedNow)).toEqual(
      rank(fixtureCatalog, r, undefined, fixedNow),
    );
    expect(rank(fixtureCatalog, r, undefined, fixedNow).some((x) => x.exploration)).toBe(true);
  });
  it('deduplicates stable content IDs', () => {
    expect(rank([fixture(1), fixture(1)], req)).toHaveLength(1);
  });
  it('semantic search uses embedding similarity', () => {
    const rows = rank(
      [fixture(1), fixture(2)],
      { ...req, query: 'conceptually related', strategy: 'semantic' },
      [1, 0, 0],
      fixedNow,
    );
    expect(rows[0].content.id).toBe('test:1');
  });
  it('falls back to keyword search and excludes unmatched content', () => {
    const rows = rank(
      [fixture(1, { embedding: undefined }), fixture(2, { embedding: undefined })],
      { ...req, query: 'mathematics' },
      undefined,
      fixedNow,
    );
    expect(rows.map((r) => r.content.id)).toEqual(['test:2']);
  });
  it('computes a semantic interest vector from explicit saved content', () => {
    const p = profileSchema.parse({ saved: ['test:1'] });
    expect(interestVector(fixtureCatalog, p)).toEqual([1, 0, 0]);
    expect(interestVector(fixtureCatalog, { ...p, personalized: false })).toBeUndefined();
  });
  it('different presets produce meaningfully different ordered lists', () => {
    const rows = (name: string) =>
      rank(fixtureCatalog, { ...req, controls: presets[name] }, undefined, fixedNow).map(
        (r) => r.content.id,
      );
    expect(rows('Academic Mode')).not.toEqual(rows('Surprise Me'));
    expect(rows('Evergreen Classics')).not.toEqual(rows('Deep Learning'));
  });
  it('diversity reranking reduces adjacent creator concentration', () => {
    const candidates = Array.from({ length: 8 }, (_, i) =>
      fixture(i, {
        title: 'Topic',
        topics: ['Mathematics'],
        creatorId: i < 4 ? 'dominant' : `other-${i}`,
        duration: 600,
        subscribers: 1000,
        evidence: [],
        depth: 0.5,
        publishedAt: null,
        embedding: undefined,
      }),
    );
    const rows = rank(candidates, req, undefined, fixedNow);
    expect(new Set(rows.slice(0, 4).map((r) => r.content.creatorId)).size).toBeGreaterThan(1);
    expect(rows[1].diversityPenalty).toBeGreaterThan(0);
  });
  it('filters by actual topic', () => {
    expect(rank(fixtureCatalog, { ...req, topic: 'Physics' })).toEqual([]);
  });
  it('does not fabricate trust evidence', () => {
    const row = rank([fixture(1, { evidence: [] })], req)[0];
    expect(row.breakdown.trust.value).toBe(0);
    expect(row.breakdown.trust.evidence).toContain('0 distinct source links');
  });
  it('cosine handles invalid dimensions and zero vectors', () => {
    expect(cosine([1], [1, 0])).toBeNull();
    expect(cosine([0], [0])).toBe(0);
    expect(cosine([1, 0], [1, 0])).toBe(1);
  });
});
describe('portable explicit interests', () => {
  it('feedback updates topics without mutating the original profile', () => {
    const p = profileSchema.parse({});
    const next = applyFeedback(p, fixture(1), 'more');
    expect(next.topics['Machine Learning']).toBe(0.2);
    expect(p.feedback).toEqual([]);
    expect(next.feedback).toHaveLength(1);
  });
  it('negative feedback lowers a content record’s rank', () => {
    const p = applyFeedback(req.profile, fixture(1), 'irrelevant');
    const row = rank(fixtureCatalog, { ...req, profile: p }, undefined, fixedNow).find(
      (r) => r.content.id === 'test:1',
    )!;
    expect(row.score).toBeLessThan(0.1);
  });
  it('adjusts difficulty and records discoveries', () => {
    expect(applyFeedback(req.profile, fixture(1), 'too-basic').preferredDifficulty).toBeCloseTo(
      0.65,
    );
    expect(applyFeedback(req.profile, fixture(1), 'too-advanced').preferredDifficulty).toBeCloseTo(
      0.45,
    );
    expect(applyFeedback(req.profile, fixture(1), 'discovery').explored).toContain(
      'Machine Learning',
    );
  });
  it('disabling personalization ignores topics, saves and feedback', () => {
    const p = profileSchema.parse({
      personalized: false,
      topics: { Mathematics: 1 },
      saved: ['test:2'],
      feedback: [{ id: 'test:1', kind: 'irrelevant' }],
    });
    expect(rank(fixtureCatalog, { ...req, profile: p }, undefined, fixedNow)).toEqual(
      rank(
        fixtureCatalog,
        { ...req, profile: { ...req.profile, personalized: false } },
        undefined,
        fixedNow,
      ),
    );
  });
  it('roundtrips JSON and rejects unknown fields or corrupted values', () => {
    const p = applyFeedback(req.profile, fixture(1), 'discovery');
    expect(profileSchema.parse(JSON.parse(JSON.stringify(p)))).toEqual(p);
    expect(() => profileSchema.parse({ ...p, score: 999 })).toThrow();
    expect(() => profileSchema.parse({ ...p, topics: { X: 5 } })).toThrow();
    expect(() => controlsSchema.parse({ depth: 4 })).toThrow();
  });
});
describe('reproducible evaluation', () => {
  it('computes precision and NDCG from explicit judgments', () => {
    const rows = rank(
      [fixture(1), fixture(2)],
      { ...req, strategy: 'semantic', query: 'neural' },
      [1, 0, 0],
      fixedNow,
    );
    const m = metrics(rows, [fixture(1), fixture(2)], { 'test:1': 1 }, 2);
    expect(m.precisionAtK).toBe(0.5);
    expect(m.ndcgAtK).toBe(1);
    expect(m.catalogCoverage).toBeGreaterThan(0);
  });
  it('reports unknown usefulness when judgments are absent', () => {
    expect(metrics([], fixtureCatalog).precisionAtK).toBeNull();
    expect(metrics([], fixtureCatalog).ndcgAtK).toBeNull();
  });
  it('compares five strategies on the same candidate set', () => {
    const results = evaluate(fixtureCatalog, req, {}, undefined, fixedNow);
    expect(results).toHaveLength(5);
    expect(
      results.every((r) => r.metrics.catalogCoverage === results[0].metrics.catalogCoverage),
    ).toBe(true);
  });
});
