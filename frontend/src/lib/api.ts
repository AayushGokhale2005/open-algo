import type {
  Content,
  Controls,
  Profile,
  Ranked,
  Strategy,
  RecommendationRequest,
  ContentKind,
} from '../../../backend/src/schema';
export type { Content, Controls, Profile, Ranked, Strategy, RecommendationRequest, ContentKind };
export const API = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8787';
export async function api<T>(path: string, body?: unknown, signal?: AbortSignal): Promise<T> {
  const response = await fetch(`${API}/api${path}`, {
    method: body === undefined ? 'GET' : 'POST',
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: signal
      ? AbortSignal.any([signal, AbortSignal.timeout(30000)])
      : AbortSignal.timeout(30000),
  });
  const data: unknown = await response.json();
  if (!response.ok) {
    const message =
      typeof data === 'object' && data !== null && 'error' in data && typeof data.error === 'string'
        ? data.error
        : 'Request failed. Please retry.';
    throw new Error(message);
  }
  return data as T;
}
export type DiscoveryStatus = {
  refreshing: boolean;
  pending: number;
  failed: number;
  lastCompletedAt: string | null;
};
export type Feed = {
  videos: Ranked[];
  mode: string;
  candidates: number;
  total?: number;
  offset?: number;
  hasMore?: boolean;
  catalogRevision?: number;
  discovery?: DiscoveryStatus;
  request?: RecommendationRequest;
};
export type CatalogHealth = {
  signals?: { duration: number; recency: number; depth: number; creators: number; trust: number };
  catalogSize: number;
  embeddings: boolean;
  catalogRevision: number;
  discovery: DiscoveryStatus;
  sources: { provider: string; kind: string; count: number }[];
};
export type SourceCatalog = {
  youtubeReady?: boolean;
  enabled: boolean;
  discovery: DiscoveryStatus;
  sources: {
    id: string;
    name: string;
    type?: string;
    provider: string;
    kind: ContentKind;
    count: number;
    refresh: {
      status: string;
      error: string | null;
      completed_at: string | null;
      imported: number;
    } | null;
  }[];
};
export type Topic = { id: string; name: string; count: number };
export type LearningPath = {
  id: string;
  goal: string;
  notice: string;
  steps: { order: number; video: Content; reason: string; completed: boolean }[];
};
export type Graph = {
  nodes: {
    id: string;
    name: string;
    description: string;
    provenance: string;
    confidence: number;
    videoCount: number;
  }[];
  edges: {
    source_id: string;
    target_id: string;
    kind: string;
    provenance: string;
    confidence: number;
  }[];
};
export const defaults: Controls = {
  depth: 0.55,
  novelty: 0.4,
  trust: 0.5,
  recency: 0.2,
  duration: 0.55,
  exploration: 0.25,
  creators: 0.4,
};
export const emptyProfile: Profile = {
  version: 1,
  personalized: true,
  topics: {},
  saved: [],
  collections: {},
  feedback: [],
  explored: [],
  preferredDifficulty: 0.55,
  preferredDuration: 0.55,
};
export const topicNames = [
  'Computer Science',
  'Machine Learning',
  'Systems Programming',
  'Mathematics',
  'Physics',
  'Engineering',
  'Economics',
  'Philosophy',
  'History',
];
