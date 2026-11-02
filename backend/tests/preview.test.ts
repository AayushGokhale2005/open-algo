import { it, expect, vi } from 'vitest';
import { previewRanking, rankingFingerprint } from '../../frontend/src/lib/ranking-preview';
import { recommendSchema } from '../src/schema';
import { rank } from '../src/engine';
import { fixtureCatalog, fixedNow } from './fixtures';
it('does not show a permanent preview for equivalent profile key ordering or collection changes', () => {
  const req = recommendSchema.parse({});
  const reordered = {
    ...req,
    controls: {
      creators: req.controls.creators,
      exploration: req.controls.exploration,
      duration: req.controls.duration,
      recency: req.controls.recency,
      trust: req.controls.trust,
      novelty: req.controls.novelty,
      depth: req.controls.depth,
    },
    profile: { ...req.profile, collections: { ReadLater: ['test:1'] } },
  };
  expect(rankingFingerprint(req)).toBe(rankingFingerprint(reordered));
  expect(
    previewRanking(
      { videos: rank(fixtureCatalog, req), mode: 'keyword', candidates: 24, request: req },
      reordered,
    ),
  ).toBeNull();
});
it('immediately reranks visible candidates when a supported control changes', () => {
  const clock = vi.spyOn(Date, 'now').mockReturnValue(fixedNow);
  const req = recommendSchema.parse({});
  const rows = rank(fixtureCatalog, req);
  const changed = { ...req, controls: { ...req.controls, depth: 1 } };
  expect(
    previewRanking({ videos: rows, mode: 'keyword', candidates: 24, request: req }, changed),
  ).toEqual(
    rank(
      rows.map((r) => r.content),
      changed,
    ),
  );
  clock.mockRestore();
});
it('keeps semantic ranking and newly selected sources authoritative on the server', () => {
  const req = recommendSchema.parse({});
  const data = {
    videos: rank(fixtureCatalog, req),
    mode: 'semantic',
    candidates: 24,
    request: req,
  };
  expect(previewRanking(data, { ...req, controls: { ...req.controls, depth: 1 } })).toBeNull();
  expect(
    previewRanking({ ...data, mode: 'keyword' }, { ...req, providers: ['substack'] }),
  ).toBeNull();
});
