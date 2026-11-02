'use client';
import {
  api,
  type Content,
  type Graph,
  type LearningPath,
  type Profile,
  type Ranked,
  type Topic,
} from '@/lib/api';
import { useStore } from '@/lib/store';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  Background,
  Controls as FlowControls,
  Handle,
  Position,
  ReactFlow,
  type NodeProps,
} from '@xyflow/react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpRight,
  Bookmark,
  BookOpen,
  Check,
  ChevronRight,
  Compass,
  GitFork,
  Info,
  Layers3,
  LoaderCircle,
  Network,
  Trash2,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { Button } from './ui/button';
import { SimpleVideo } from './videos';
export function Topics({
  topics,
  error,
  onSelect,
}: {
  topics: Topic[];
  error?: string;
  onSelect: (t: string) => void;
}) {
  return (
    <>
      <div className="page-heading">
        <div>
          <h1>Follow your curiosity.</h1>
          <p>Start with a subject. Find a connection you didn’t expect.</p>
        </div>
        <Compass size={30} strokeWidth={1.3} />
      </div>
      {error && <p className="inline-error">{error}</p>}
      <div className="topics-list">
        {topics.map((t, i) => (
          <button key={t.id} onClick={() => onSelect(t.name)}>
            <span className="topic-index">{String(i + 1).padStart(2, '0')}</span>
            <h2>{t.name}</h2>
            <span>
              {t.count} {t.count === 1 ? 'video' : 'videos'}
            </span>
            <ArrowUpRight size={22} />
          </button>
        ))}
      </div>
    </>
  );
}
function ConceptNode({ data }: NodeProps) {
  return (
    <div className={`concept-node ${data.selected ? 'concept-selected' : ''}`}>
      <Handle type="target" position={Position.Left} />
      <span>{String(data.label)}</span>
      <small>{String(data.count)} resources</small>
      <Handle type="source" position={Position.Right} />
    </div>
  );
}
const nodeTypes = { concept: ConceptNode };
export function KnowledgeGraph({
  onExplain,
  onFeedback,
  notify,
}: {
  onExplain: (r: Ranked) => void;
  onFeedback: (id: string, kind: Profile['feedback'][number]['kind']) => void;
  notify: (s: string) => void;
}) {
  const theme = useStore((s) => s.theme);
  const graph = useQuery({ queryKey: ['graph'], queryFn: () => api<Graph>('/graph') }),
    [selected, setSelected] = useState('');
  const detail = useQuery({
    queryKey: ['concept', selected],
    queryFn: () =>
      api<{ node: Graph['nodes'][number]; videos: Content[]; relationships: Graph['edges'] }>(
        '/graph/' + selected,
      ),
    enabled: Boolean(selected),
  });
  const nodes = useMemo(() => {
    const g = graph.data;
    if (!g) return [];
    const depths: Record<string, number> = {
      mathematics: 0,
      'computer-science': 0,
      'machine-learning': 1,
      systems: 1,
      'neural-networks': 2,
      attention: 3,
      transformers: 4,
      physics: 1,
      engineering: 2,
      history: 0,
      philosophy: 1,
      economics: 2,
    };
    const lanes: Record<string, number> = {
      mathematics: 0,
      'machine-learning': 0,
      'neural-networks': 0,
      attention: 0,
      transformers: 0,
      'computer-science': 1,
      systems: 1,
      physics: 2,
      engineering: 2,
      history: 3,
      philosophy: 3,
      economics: 3,
    };
    return g.nodes.map((n) => ({
      id: n.id,
      type: 'concept',
      position: { x: (depths[n.id] ?? 0) * 260, y: (lanes[n.id] ?? 0) * 125 },
      data: { label: n.name, count: n.videoCount, selected: selected === n.id },
    }));
  }, [graph.data, selected]);
  return (
    <>
      <div className="page-heading">
        <div>
          <h1>Knowledge is connected.</h1>
          <p>Explore concepts, suggested prerequisites, and resources that bring them to life.</p>
        </div>
        <Network size={30} strokeWidth={1.3} />
      </div>
      <p className="graph-note">
        <Info size={15} />
        Editorial concept relationships, with provenance and confidence. Suggested prerequisites are
        not universal requirements. “Prereq.” means suggested prerequisite.
      </p>
      <div className="graph-canvas">
        {graph.error ? (
          <div className="empty-state" role="alert">
            <p>{graph.error.message}</p>
            <Button onClick={() => graph.refetch()}>Retry</Button>
          </div>
        ) : graph.isPending ? (
          <div className="empty-state">Loading concept graph…</div>
        ) : (
          <ReactFlow
            colorMode={theme}
            nodes={nodes}
            edges={(graph.data?.edges ?? []).map((e) => ({
              id: `${e.source_id}-${e.target_id}`,
              source: e.source_id,
              target: e.target_id,
              label: e.kind === 'prerequisite' ? 'prereq.' : 'related',
              style: { stroke: '#737373' },
              labelStyle: { fill: 'var(--muted)', fontSize: 11 },
              animated: false,
            }))}
            nodeTypes={nodeTypes}
            onNodeClick={(_, node) => setSelected(node.id)}
            fitView
            fitViewOptions={{ padding: 0.15 }}
            minZoom={0.3}
            nodesDraggable={false}
          >
            <Background gap={24} size={1} color="#333" />
            <FlowControls showInteractive={false} />
          </ReactFlow>
        )}
      </div>
      {selected && (
        <section className="concept-detail">
          <h2>{detail.data?.node.name ?? 'Loading concept…'}</h2>
          <p>{detail.data?.node.description}</p>
          <p className="caption">
            {detail.data?.node.provenance} · Confidence {detail.data?.node.confidence}
          </p>
          {detail.error && <p role="alert">{detail.error.message}</p>}
          <div className="relation-list">
            {detail.data?.relationships.map((e) => (
              <span key={`${e.source_id}-${e.target_id}`}>
                {graph.data?.nodes.find((n) => n.id === e.source_id)?.name ?? e.source_id} →{' '}
                {graph.data?.nodes.find((n) => n.id === e.target_id)?.name ?? e.target_id}
                <small>
                  {e.kind === 'prerequisite' ? 'Suggested prerequisite' : 'Related concept'}
                </small>
                <small>
                  {e.provenance} · {e.confidence}
                </small>
              </span>
            ))}
          </div>
          <div className="video-grid">
            {detail.data?.videos.map((v) => (
              <SimpleVideo key={v.id} video={v} />
            ))}
          </div>
          {detail.data && !detail.data.videos.length && (
            <p className="muted">No resources cover this concept yet.</p>
          )}
        </section>
      )}
    </>
  );
}

export function Paths({ notify }: { notify: (s: string) => void }) {
  const { profile, controls, paths, savePath, updatePath, deletePath } = useStore(),
    [goal, setGoal] = useState(''),
    [current, setCurrent] = useState<LearningPath | null>(null);
  const generation = useMutation({
    mutationFn: () => api<LearningPath>('/paths', { goal, profile, controls, limit: 8 }),
    onSuccess: (p) => setCurrent(p),
  });
  function update(p: LearningPath) {
    setCurrent(p);
    if (paths.some((x) => x.id === p.id)) updatePath(p);
  }
  const p = current;
  return (
    <>
      <div className="page-heading">
        <div>
          <h1>From curiosity to understanding.</h1>
          <p>A thoughtful sequence of real videos, built around what you want to learn.</p>
        </div>
        <Layers3 size={30} strokeWidth={1.3} />
      </div>
      <form
        className="path-form"
        onSubmit={(e) => {
          e.preventDefault();
          generation.mutate();
        }}
      >
        <label htmlFor="learning-goal">What would you like to learn?</label>
        <div>
          <input
            id="learning-goal"
            value={goal}
            onChange={(e) => setGoal(e.target.value)}
            minLength={3}
            maxLength={500}
            placeholder="I want to learn how to build a database from scratch"
            required
          />
          <Button disabled={generation.isPending || goal.trim().length < 3}>
            {generation.isPending ? (
              <LoaderCircle size={16} className="spin" />
            ) : (
              <GitFork size={16} />
            )}
            Build learning path
          </Button>
        </div>
      </form>
      {generation.error && (
        <p role="alert" className="inline-error">
          {generation.error.message}
        </p>
      )}
      {p && (
        <section className="learning-sequence">
          <div className="section-heading">
            <h2>{p.goal}</h2>
            {p.steps.length > 0 && (
              <Button
                variant="outline"
                onClick={() => {
                  savePath(p);
                  notify('Learning path saved on this device.');
                }}
              >
                <Bookmark size={15} />
                {paths.some((x) => x.id === p.id) ? 'Saved' : 'Save path'}
              </Button>
            )}
          </div>
          <p className="muted">{p.notice}</p>
          {!p.steps.length && (
            <div className="empty-state">
              <BookOpen size={32} />
              <h2>No matching videos in the catalog</h2>
              <p>
                Import videos for this subject or try a broader learning goal. Open Algo won’t
                invent a playlist.
              </p>
            </div>
          )}
          {p.steps.length > 0 && (
            <>
              <p className="path-progress">
                {p.steps.filter((s) => s.completed).length} of {p.steps.length} completed
              </p>
              <progress max={p.steps.length} value={p.steps.filter((s) => s.completed).length} />
            </>
          )}
          {p.steps.map((s, i) => (
            <div className={`path-step ${s.completed ? 'completed' : ''}`} key={s.video.id}>
              <button
                className="step-check"
                aria-label={`Mark ${s.video.title} ${s.completed ? 'incomplete' : 'complete'}`}
                onClick={() =>
                  update({
                    ...p,
                    steps: p.steps.map((st, j) =>
                      j === i ? { ...st, completed: !st.completed } : st,
                    ),
                  })
                }
              >
                {s.completed ? <Check size={18} /> : i + 1}
              </button>
              <div>
                <SimpleVideo video={s.video} />
                <p>{s.reason}</p>
              </div>
              <div className="reorder">
                <button
                  aria-label="Move video earlier"
                  disabled={i === 0}
                  onClick={() => {
                    const steps = [...p.steps];
                    [steps[i - 1], steps[i]] = [steps[i], steps[i - 1]];
                    update({ ...p, steps });
                  }}
                >
                  <ArrowUp size={16} />
                </button>
                <button
                  aria-label="Move video later"
                  disabled={i === p.steps.length - 1}
                  onClick={() => {
                    const steps = [...p.steps];
                    [steps[i + 1], steps[i]] = [steps[i], steps[i + 1]];
                    update({ ...p, steps });
                  }}
                >
                  <ArrowDown size={16} />
                </button>
              </div>
            </div>
          ))}
        </section>
      )}
      <section className="saved-paths">
        <h2>Your learning paths</h2>
        {!paths.length && (
          <p className="muted">Saved paths and progress will appear here, on this device.</p>
        )}
        {paths.map((path) => (
          <div key={path.id}>
            <button
              onClick={() => {
                setCurrent(path);
                setGoal(path.goal);
              }}
            >
              <Layers3 size={20} />
              <span>
                {path.goal}
                <small>
                  {path.steps.filter((s) => s.completed).length}/{path.steps.length} completed
                </small>
              </span>
              <ChevronRight size={18} />
            </button>
            <button
              aria-label={`Delete path ${path.goal}`}
              onClick={() => {
                deletePath(path.id);
                if (current?.id === path.id) setCurrent(null);
              }}
            >
              <Trash2 size={16} />
            </button>
          </div>
        ))}
      </section>
    </>
  );
}
