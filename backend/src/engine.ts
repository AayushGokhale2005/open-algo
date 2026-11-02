import type {
  Breakdown,
  Content,
  Controls,
  FeatureKey,
  Profile,
  Ranked,
  RecommendationRequest,
} from './schema';
export const clamp = (n: number) => (Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : 0.5);
const stopWords = new Set(
  'a an and are as at be by can could do does for from how i in into is it learn me my of on or our the their them these this to want what when where which with would you your about videos video explanations explain underrated university'.split(
    ' ',
  ),
);
export const tokens = (text: string) => [
  ...new Set(
    (text.toLowerCase().match(/[\p{L}\p{N}]{2,}/gu) ?? [])
      .filter((word) => !stopWords.has(word))
      .map((word) =>
        word.length > 4 && word.endsWith('s') && !word.endsWith('ss') ? word.slice(0, -1) : word,
      ),
  ),
];
export function overlap(a: string[], b: string[]) {
  return a.length && b.length
    ? a.filter((x) => b.includes(x)).length / Math.sqrt(a.length * b.length)
    : 0;
}
export function cosine(a?: number[], b?: number[]) {
  if (!a?.length || !b?.length || a.length !== b.length) return null;
  const dot = a.reduce((s, v, i) => s + v * b[i], 0),
    mag = Math.hypot(...a) * Math.hypot(...b);
  return mag ? clamp(dot / mag) : 0;
}
export function weights(c: Controls): Record<FeatureKey, number> {
  const raw = {
    relevance: 2.5 * (1 - 0.65 * c.exploration),
    quality: 0.6,
    novelty: 0.1 + 1.2 * c.novelty,
    trust: 0.1 + 1.5 * c.trust,
    depth: 0.3 + c.depth,
    creators: 0.1 + 1.2 * c.creators,
    recency: 0.05 + 1.3 * c.recency,
    duration: 0.3 + 0.4 * c.duration,
    feedback: 1.2,
  };
  const total = Object.values(raw).reduce((a, b) => a + b, 0);
  return Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, v / total])) as Record<
    FeatureKey,
    number
  >;
}
export function applyFeedback(
  profile: Profile,
  content: Content,
  kind: Profile['feedback'][number]['kind'],
): Profile {
  const next = structuredClone(profile);
  next.feedback = [
    ...next.feedback.filter((f) => f.id !== content.id),
    { id: content.id, kind },
  ].slice(-500);
  const delta =
    kind === 'more' || kind === 'discovery'
      ? 0.2
      : kind === 'less' || kind === 'irrelevant'
        ? -0.2
        : 0;
  for (const topic of content.topics)
    next.topics[topic] = Math.max(-1, Math.min(1, (next.topics[topic] ?? 0) + delta));
  if (kind === 'too-basic') next.preferredDifficulty = clamp(next.preferredDifficulty + 0.1);
  if (kind === 'too-advanced') next.preferredDifficulty = clamp(next.preferredDifficulty - 0.1);
  if (kind === 'discovery')
    next.explored = [...new Set([...next.explored, ...content.topics])].slice(-100);
  return next;
}
export function interestVector(catalog: Content[], profile: Profile): number[] | undefined {
  if (!profile.personalized) return;
  const positive = new Set([
    ...profile.saved,
    ...profile.feedback.filter((f) => ['more', 'discovery'].includes(f.kind)).map((f) => f.id),
  ]);
  const vectors = catalog
    .filter((v) => positive.has(v.id) && v.embedding?.length)
    .map((v) => v.embedding!);
  if (!vectors.length) return;
  return vectors[0].map((_, i) => vectors.reduce((s, v) => s + (v[i] ?? 0), 0) / vectors.length);
}
export function rank(
  catalog: Content[],
  req: RecommendationRequest,
  queryVector?: number[],
  now = Date.now(),
): Ranked[] {
  const c = req.controls,
    p = req.profile,
    w = weights(c),
    queryTokens = tokens(req.query);
  const effectiveTopics = { ...p.topics };
  if (p.personalized) {
    const saved = new Set(p.saved);
    for (const content of catalog.filter((v) => saved.has(v.id)))
      for (const topic of content.topics)
        if ((p.topics[topic] ?? 0) >= 0)
          effectiveTopics[topic] = clamp((effectiveTopics[topic] ?? 0) + 0.15);
  }
  const liked = p.personalized
    ? Object.entries(effectiveTopics)
        .filter(([, value]) => value > 0)
        .map(([topic]) => topic)
    : [];
  const vector = req.query ? queryVector : interestVector(catalog, p);
  const unique = [...new Map(catalog.map((v) => [v.id, v])).values()];
  const candidates = unique.filter(
    (v) =>
      (!req.topic || v.topics.includes(req.topic)) &&
      (!req.kind || (v.kind ?? 'video') === req.kind) &&
      (!req.providers.length || req.providers.includes(v.provider)) &&
      (req.collection !== 'hidden-gems' || (v.subscribers !== null && v.subscribers < 100000)) &&
      (req.collection !== 'deep-dives' || (v.duration ?? 0) >= 1800) &&
      (req.collection !== 'new' || !v.topics.some((t) => liked.includes(t))) &&
      (req.collection !== 'community' || v.evidence.length > 0),
  );
  const rows: Ranked[] = candidates
    .map((v) => {
      const match = overlap(
        queryTokens,
        tokens(`${v.title} ${v.description} ${v.topics.join(' ')}`),
      );
      const semantic = cosine(vector, v.embedding);
      const topic = liked.length
        ? clamp(
            v.topics.reduce((s, t) => s + Math.max(0, effectiveTopics[t] ?? 0), 0) /
              Math.max(1, v.topics.length),
          )
        : 0.5;
      const relevance = req.query
        ? semantic === null
          ? match
          : 0.75 * semantic + 0.25 * match
        : semantic === null
          ? topic
          : 0.6 * semantic + 0.4 * topic;
      const known =
        p.personalized && v.topics.some((t) => liked.includes(t) || p.explored.includes(t));
      const feedback = p.personalized ? p.feedback.find((f) => f.id === v.id)?.kind : undefined;
      const negativeTopic = p.personalized
        ? Math.min(0, ...v.topics.map((t) => p.topics[t] ?? 0))
        : 0;
      const age = v.publishedAt ? Math.max(0, (now - Date.parse(v.publishedAt)) / 86400000) : null;
      const targetDepth = p.personalized ? (c.depth + p.preferredDifficulty) / 2 : c.depth;
      const values: Record<FeatureKey, number> = {
        relevance,
        quality:
          [
            v.description.length > 100,
            v.duration !== null,
            v.topics.length > 0,
            v.provenance.length > 0,
          ].filter(Boolean).length / 4,
        novelty: liked.length ? (known ? 0.2 : 0.9) : 0.5,
        trust: clamp(Math.log1p(v.evidence.length) / Math.log(6)),
        depth: v.depth === null ? 0.5 : 1 - Math.abs(v.depth - targetDepth),
        creators: v.subscribers === null ? 0.5 : 1 - clamp(Math.log10(1 + v.subscribers) / 7),
        recency:
          age === null
            ? 0.5
            : (1 - c.recency) * (1 - Math.exp(-age / 730)) + c.recency * Math.exp(-age / 365),
        duration:
          v.duration === null
            ? 0.5
            : 1 -
              Math.abs(
                clamp(Math.log1p(v.duration / 60) / Math.log(181)) -
                  (p.personalized ? (c.duration + p.preferredDuration) / 2 : c.duration),
              ),
        feedback: clamp(
          (feedback === 'more' || feedback === 'discovery'
            ? 1
            : feedback === 'less' || feedback === 'irrelevant'
              ? 0
              : 0.5) +
            negativeTopic / 2,
        ),
      };
      const notes: Record<FeatureKey, string> = {
        relevance: req.query
          ? semantic === null
            ? 'Keyword overlap; semantic embeddings unavailable.'
            : 'Embedding cosine similarity and keyword overlap.'
          : liked.length
            ? 'Explicit topic preferences, saved-content topic overlap and embeddings when available.'
            : 'Neutral relevance until you choose interests.',
        quality: 'Metadata completeness heuristic; not an objective assessment of quality.',
        novelty: liked.length
          ? known
            ? 'Topic appears in your interests or explored subjects.'
            : 'Topic is outside your explicit interests.'
          : 'Neutral: no interest history.',
        trust: `${v.evidence.length} distinct source links; links are evidence, not independent votes.`,
        depth:
          v.depth === null
            ? 'Unknown difficulty; neutral default.'
            : 'Estimated difficulty compared with your preferred depth.',
        creators:
          v.subscribers === null
            ? 'Channel size unavailable; neutral default.'
            : 'Log-scaled channel subscriber count from provider metadata.',
        recency: v.publishedAt
          ? `Publication date: ${v.publishedAt.slice(0, 10)}.`
          : 'Publication date unavailable; neutral default.',
        duration:
          v.duration === null
            ? 'Duration unavailable; neutral default.'
            : `${Math.round(v.duration / 60)} minutes compared with selected duration.`,
        feedback: feedback
          ? `Explicit feedback: ${feedback}.`
          : negativeTopic < 0
            ? 'Reduced by negative topic preferences.'
            : 'No explicit feedback; neutral default.',
      };
      const breakdown = Object.fromEntries(
        Object.entries(values).map(([k, n]) => {
          const key = k as FeatureKey;
          return [
            key,
            {
              value: clamp(n),
              weight: w[key],
              contribution: clamp(n) * w[key],
              evidence: notes[key],
            },
          ];
        }),
      ) as Breakdown;
      let score = Object.values(breakdown).reduce((s, x) => s + x.contribution, 0);
      if (req.strategy === 'topic') score = topic;
      if (req.strategy === 'semantic') score = semantic ?? match;
      if (req.strategy === 'community') score = values.trust;
      const feedbackMultiplier =
        p.personalized && ['known', 'irrelevant', 'later'].includes(feedback ?? '')
          ? feedback === 'later'
            ? 0.4
            : 0.05
          : 1;
      score *= feedbackMultiplier;
      const reason = req.query
        ? `Matches “${req.query}” through ${semantic === null ? 'keywords' : 'semantic and keyword retrieval'}.`
        : liked.length && known
          ? 'Connected to your chosen interests.'
          : v.evidence.length
            ? `Discovered through ${v.evidence[0].source}.`
            : 'A catalog discovery with traceable source metadata.';
      return {
        content: v,
        score,
        strategy: req.strategy,
        feedbackMultiplier,
        breakdown,
        reason,
        diversityPenalty: 0,
        exploration: false,
        uncertainty: [
          ...(v.depth === null ? ['Difficulty unknown'] : ['Difficulty is an estimate']),
          ...(v.subscribers === null ? ['Channel size unknown'] : []),
          ...(!v.embedding ? ['Semantic embedding unavailable'] : []),
        ],
      };
    })
    .filter((v) => !req.query || v.breakdown.relevance.value > 0);
  rows.sort((a, b) => b.score - a.score || a.content.id.localeCompare(b.content.id));
  if (req.strategy !== 'diverse') return rows.slice(0, req.limit);
  const selected: Ranked[] = [],
    remaining = [...rows];
  const exploreRate = liked.length ? c.exploration * 0.5 : 0;
  while (remaining.length && selected.length < req.limit) {
    const needExplore =
      selected.filter((v) => v.exploration).length <
      Math.floor((selected.length + 1) * exploreRate);
    let best = -1,
      bestScore = -Infinity,
      penalty = 0;
    for (let i = 0; i < remaining.length; i++) {
      const row = remaining[i],
        outside = !row.content.topics.some((t) => liked.includes(t));
      if (
        needExplore &&
        !outside &&
        remaining.some((r) => !r.content.topics.some((t) => liked.includes(t)))
      )
        continue;
      const sim = selected.length
        ? Math.max(
            ...selected.map(
              (s) =>
                0.65 * overlap(s.content.topics, row.content.topics) +
                0.35 * Number(s.content.creatorId === row.content.creatorId),
            ),
          )
        : 0;
      const creatorCount = selected.filter(
        (s) => s.content.creatorId === row.content.creatorId,
      ).length;
      const pen = 0.18 * sim + 0.12 * creatorCount,
        val = row.score - pen;
      if (val > bestScore) {
        best = i;
        bestScore = val;
        penalty = pen;
      }
    }
    const [picked] = remaining.splice(best, 1);
    picked.diversityPenalty = penalty;
    picked.exploration = needExplore && !picked.content.topics.some((t) => liked.includes(t));
    if (picked.exploration) picked.reason += ' Included by your exploration budget.';
    selected.push(picked);
  }
  return selected;
}
// A policy boundary for future bandit experiments; production remains deterministic.
export interface ExplorationPolicy {
  select(candidates: Content[], budget: number, profile: Profile): Content[];
}
