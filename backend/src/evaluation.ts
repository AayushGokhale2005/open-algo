import { overlap, rank } from './engine';
import { strategies, type Content, type Ranked, type RecommendationRequest } from './schema';
export function metrics(
  rows: Ranked[],
  catalog: Content[],
  judgments: Record<string, number> = {},
  k = 10,
) {
  const top = rows.slice(0, k),
    relevant = top.filter((r) => (judgments[r.content.id] ?? 0) > 0).length;
  const dcg = (values: number[]) =>
    values.reduce((s, g, i) => s + (2 ** g - 1) / Math.log2(i + 2), 0);
  const gains = top.map((r) => judgments[r.content.id] ?? 0),
    ideal = Object.values(judgments)
      .sort((a, b) => b - a)
      .slice(0, k);
  let distance = 0,
    pairs = 0;
  for (let i = 0; i < top.length; i++)
    for (let j = i + 1; j < top.length; j++) {
      distance += 1 - overlap(top[i].content.topics, top[j].content.topics);
      pairs++;
    }
  const hasJudgments = Object.keys(judgments).length > 0;
  return {
    precisionAtK: hasJudgments ? relevant / k : null,
    ndcgAtK: hasJudgments && dcg(ideal) > 0 ? dcg(gains) / dcg(ideal) : null,
    catalogCoverage: catalog.length
      ? new Set(top.map((r) => r.content.id)).size / catalog.length
      : 0,
    intraListDiversity: pairs ? distance / pairs : 0,
    creatorDiversity: top.length
      ? new Set(top.map((r) => r.content.creatorId)).size / top.length
      : 0,
    novelty: top.length ? top.reduce((s, r) => s + r.breakdown.novelty.value, 0) / top.length : 0,
  };
}
export function evaluate(
  catalog: Content[],
  request: RecommendationRequest,
  judgments: Record<string, number> = {},
  queryVector?: number[],
  now = Date.now(),
) {
  return strategies.map((strategy) => {
    const rows = rank(catalog, { ...request, strategy }, queryVector, now);
    return {
      strategy,
      ranking: rows.map((r) => ({ id: r.content.id, title: r.content.title, score: r.score })),
      metrics: metrics(rows, catalog, judgments, Math.min(10, request.limit)),
    };
  });
}
