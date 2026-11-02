import { z } from 'zod';
export const controlsSchema = z
  .object({
    depth: z.number().min(0).max(1).default(0.55),
    novelty: z.number().min(0).max(1).default(0.4),
    trust: z.number().min(0).max(1).default(0.5),
    recency: z.number().min(0).max(1).default(0.2),
    duration: z.number().min(0).max(1).default(0.55),
    exploration: z.number().min(0).max(1).default(0.25),
    creators: z.number().min(0).max(1).default(0.4),
  })
  .strict();
export const feedbackKinds = [
  'more',
  'less',
  'too-basic',
  'too-advanced',
  'known',
  'irrelevant',
  'later',
  'discovery',
] as const;
export const feedbackSchema = z
  .object({ id: z.string().max(100), kind: z.enum(feedbackKinds) })
  .strict();
export const profileSchema = z
  .object({
    version: z.literal(1).default(1),
    personalized: z.boolean().default(true),
    topics: z
      .record(z.string().max(80), z.number().min(-1).max(1))
      .refine((x) => Object.keys(x).length <= 50)
      .default({}),
    saved: z.array(z.string().max(100)).max(1000).default([]),
    collections: z
      .record(z.string().min(1).max(60), z.array(z.string().max(100)).max(1000))
      .refine((x) => Object.keys(x).length <= 30)
      .default({}),
    feedback: z.array(feedbackSchema).max(500).default([]),
    explored: z.array(z.string().max(80)).max(100).default([]),
    preferredDifficulty: z.number().min(0).max(1).default(0.55),
    preferredDuration: z.number().min(0).max(1).default(0.55),
  })
  .strict();
export const strategies = ['topic', 'semantic', 'community', 'hybrid', 'diverse'] as const;
export const contentKinds = [
  'video',
  'article',
  'course',
  'paper',
  'repository',
  'podcast',
] as const;
export type ContentKind = (typeof contentKinds)[number];
export const recommendSchema = z
  .object({
    query: z.string().max(500).default(''),
    topic: z.string().max(80).optional(),
    kind: z.enum(contentKinds).optional(),
    providers: z.array(z.string().max(60)).max(20).default([]),
    offset: z.number().int().min(0).max(2000).default(0),
    collection: z.enum(['all', 'hidden-gems', 'deep-dives', 'new', 'community']).default('all'),
    controls: controlsSchema.default(() => controlsSchema.parse({})),
    profile: profileSchema.default(() => profileSchema.parse({})),
    strategy: z.enum(strategies).default('diverse'),
    limit: z.number().int().min(1).max(60).default(24),
  })
  .strict();
export type Controls = z.infer<typeof controlsSchema>;
export type Profile = z.infer<typeof profileSchema>;
export type RecommendationRequest = z.infer<typeof recommendSchema>;
export type Strategy = (typeof strategies)[number];
export type Evidence = { source: string; url: string; observedAt: string; points?: number };
// Provider-neutral record: the engine has no YouTube dependencies.
export type ArticleReading = { text: string; truncated: boolean };
export type Content = {
  reading?: ArticleReading;
  kind?: ContentKind;
  sourceLabel?: string;
  id: string;
  provider: string;
  externalId: string;
  url: string;
  title: string;
  description: string;
  creatorId: string;
  creator: string;
  thumbnail: string | null;
  publishedAt: string | null;
  duration: number | null;
  subscribers: number | null;
  topics: string[];
  depth: number | null;
  format: string | null;
  summary: string | null;
  concepts: string[];
  prerequisites: string[];
  estimates: string[];
  evidence: Evidence[];
  provenance: Evidence[];
  embedding?: number[];
  embeddingModel?: string;
};
export type FeatureKey =
  | 'relevance'
  | 'quality'
  | 'novelty'
  | 'trust'
  | 'depth'
  | 'creators'
  | 'recency'
  | 'duration'
  | 'feedback';
export type Breakdown = Record<
  FeatureKey,
  { value: number; weight: number; contribution: number; evidence: string }
>;
export type Ranked = {
  strategy: Strategy;
  feedbackMultiplier: number;
  content: Content;
  score: number;
  breakdown: Breakdown;
  reason: string;
  diversityPenalty: number;
  exploration: boolean;
  uncertainty: string[];
};
export const presets: Record<string, Controls> = {
  Balanced: controlsSchema.parse({}),
  'Deep Learning': {
    depth: 0.9,
    novelty: 0.3,
    trust: 0.65,
    recency: 0.5,
    duration: 0.85,
    exploration: 0.1,
    creators: 0.3,
  },
  'Hidden Gems': {
    depth: 0.6,
    novelty: 0.8,
    trust: 0.25,
    recency: 0.3,
    duration: 0.5,
    exploration: 0.65,
    creators: 1,
  },
  'Academic Mode': {
    depth: 1,
    novelty: 0.2,
    trust: 0.85,
    recency: 0.1,
    duration: 1,
    exploration: 0.15,
    creators: 0.15,
  },
  'Surprise Me': {
    depth: 0.5,
    novelty: 1,
    trust: 0.3,
    recency: 0.5,
    duration: 0.4,
    exploration: 1,
    creators: 0.8,
  },
  'Evergreen Classics': {
    depth: 0.7,
    novelty: 0.3,
    trust: 1,
    recency: 0,
    duration: 0.8,
    exploration: 0.3,
    creators: 0.2,
  },
};
