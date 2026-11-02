import { rank } from '../../../backend/src/engine';
import type { Feed, RecommendationRequest } from './api';
// Compare ranking inputs by meaning, not JSON property order or unrelated collection state.
export function rankingFingerprint(req: RecommendationRequest) {
  const profile = req.profile;
  return JSON.stringify([
    Object.entries(req.controls).sort(([a], [b]) => a.localeCompare(b)),
    req.strategy,
    profile.personalized ?? true,
    Object.entries(profile.topics ?? {}).sort(([a], [b]) => a.localeCompare(b)),
    [...(profile.saved ?? [])].sort(),
    (profile.feedback ?? []).map((item) => [item.id, item.kind]),
    [...(profile.explored ?? [])].sort(),
    profile.preferredDifficulty ?? 0.55,
    profile.preferredDuration ?? 0.55,
  ]);
}
export function previewRanking(
  data: Feed | undefined,
  request: RecommendationRequest,
  saved = false,
) {
  if (!data?.request || data.mode !== 'keyword' || saved) return null;
  const previous = data.request;
  if (
    previous.query !== request.query ||
    previous.topic !== request.topic ||
    previous.kind !== request.kind ||
    previous.offset !== request.offset ||
    previous.collection !== request.collection ||
    JSON.stringify(previous.providers) !== JSON.stringify(request.providers) ||
    rankingFingerprint(previous) === rankingFingerprint(request)
  )
    return null;
  return rank(
    data.videos.map((row) => row.content),
    { ...request, offset: 0 },
  );
}
