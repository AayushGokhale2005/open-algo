import { evaluate } from '../src/evaluation';
import { recommendSchema } from '../src/schema';
import { fixtureCatalog, fixedNow } from '../tests/fixtures';
console.log(
  'SYNTHETIC FIXTURE BENCHMARK — reproducibility check, not a claim about real-world quality.',
);
const judgments = Object.fromEntries(
  fixtureCatalog.map((v) => [v.id, v.topics.includes('Machine Learning') ? 2 : 0]),
);
const results = evaluate(
  fixtureCatalog,
  recommendSchema.parse({
    query: '',
    controls: { exploration: 0.6 },
    profile: { topics: { 'Machine Learning': 0.8 }, saved: ['test:1'] },
    limit: 10,
  }),
  judgments,
  [1, 0, 0],
  fixedNow,
);
console.table(results.map((r) => ({ strategy: r.strategy, ...r.metrics })));
