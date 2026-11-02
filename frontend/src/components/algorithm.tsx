'use client';
import { API, api, defaults, type Controls, type CatalogHealth } from '@/lib/api';
import type { Strategy } from '@/lib/api';
import { useStore } from '@/lib/store';
import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  ArrowUpRight,
  Check,
  FlaskConical,
  GitFork,
  Plus,
  RotateCcw,
} from 'lucide-react';
import { useState } from 'react';
import { Button } from './ui/button';
const controlLabels: {
  key: keyof Controls;
  title: string;
  left: string;
  right: string;
  description: string;
}[] = [
  {
    key: 'depth',
    title: 'Technical depth',
    left: 'Beginner-friendly',
    right: 'Research-level',
    description: 'Match the complexity you’re looking for.',
  },
  {
    key: 'novelty',
    title: 'Novelty',
    left: 'Familiar topics',
    right: 'Unexpected discoveries',
    description: 'Give unfamiliar subjects more room.',
  },
  {
    key: 'trust',
    title: 'Community trust',
    left: 'Emerging content',
    right: 'Strongly endorsed',
    description: 'Weight traceable community source links.',
  },
  {
    key: 'recency',
    title: 'Recency',
    left: 'Timeless classics',
    right: 'Recently published',
    description: 'Choose how much publication date matters.',
  },
  {
    key: 'duration',
    title: 'Video duration',
    left: 'Short explanations',
    right: 'Long-form deep dives',
    description: 'Make space for the amount of time you have.',
  },
  {
    key: 'exploration',
    title: 'Exploration',
    left: 'Highly personalized',
    right: 'Outside my interests',
    description: 'Reserve space beyond your existing interests.',
  },
  {
    key: 'creators',
    title: 'Creator discovery',
    left: 'Established creators',
    right: 'Smaller channels',
    description: 'Prioritize smaller creators when channel-size data exists.',
  },
];
export function AlgorithmControls({
  compact = false,
  notify,
}: {
  compact?: boolean;
  notify: (s: string) => void;
}) {
  const {
      controls,
      setControls,
      preset,
      applyPreset,
      customPresets,
      savePreset,
      strategy,
      setStrategy,
      profile,
    } = useStore(),
    [name, setName] = useState('');
  const presets = useQuery({
    queryKey: ['presets'],
    queryFn: () => api<Record<string, Controls>>('/presets'),
  });
  const health = useQuery({ queryKey: ['health'], queryFn: () => api<CatalogHealth>('/health') });
  const note = (key: keyof Controls) => {
    if (!['hybrid', 'diverse'].includes(strategy))
      return 'Adjusting a control switches this baseline back to Hybrid + diversity.';
    if (
      (key === 'novelty' || key === 'exploration') &&
      (!profile.personalized || !Object.values(profile.topics).some((value) => value > 0))
    )
      return 'Choose interests in your profile to distinguish familiar from unfamiliar subjects.';
    if (key === 'duration' && health.data?.signals?.duration === 0)
      return 'Duration is unknown in this catalog. Import rich YouTube metadata to use this signal.';
    if (key === 'creators' && health.data?.signals?.creators === 0)
      return 'Channel size is unknown. This signal stays neutral until verified data is available.';
    if (key === 'trust' && health.data?.signals?.trust === 0)
      return 'No community evidence has been imported yet. This signal stays neutral.';
    return null;
  };
  return (
    <div className={`algorithm-controls ${compact ? 'compact' : ''}`}>
      <p className="muted">
        A recommendation engine that answers to you. Supported signals update the ranking live;
        unavailable metadata stays neutral.
      </p>
      <label className="strategy-select">
        Ranking strategy
        <select value={strategy} onChange={(e) => setStrategy(e.target.value as Strategy)}>
          <option value="diverse">Hybrid + diversity</option>
          <option value="hybrid">Weighted hybrid</option>
          <option value="topic">Topic similarity</option>
          <option value="semantic">Semantic / keyword fallback</option>
          <option value="community">Community evidence</option>
        </select>
      </label>
      <div className="preset-list">
        {Object.entries({ ...presets.data, ...customPresets }).map(([n, c]) => (
          <button
            key={n}
            className={`preset ${preset === n ? 'selected' : ''}`}
            onClick={() => applyPreset(n, c)}
          >
            {preset === n && <Check size={13} />}
            {n}
          </button>
        ))}
      </div>
      {presets.error && (
        <p className="inline-error">
          Couldn’t load built-in presets. Individual controls still work.
        </p>
      )}
      <div className="sliders">
        {controlLabels.map(({ key, title, left, right, description }) => (
          <div className="slider-control" key={key}>
            <div className="slider-title">
              <label htmlFor={`control-${compact ? 'panel' : 'lab'}-${key}`}>{title}</label>
              <output>{Math.round(controls[key] * 100)}%</output>
            </div>
            <p>{description}</p>
            {note(key) && <p className="capability-note">{note(key)}</p>}
            <input
              id={`control-${compact ? 'panel' : 'lab'}-${key}`}
              type="range"
              min={0}
              max={100}
              value={Math.round(controls[key] * 100)}
              onChange={(e) => setControls({ [key]: Number(e.target.value) / 100 })}
              style={{ '--range': `${controls[key] * 100}%` } as React.CSSProperties}
            />
            <div className="slider-labels">
              <span>{left}</span>
              <span>{right}</span>
            </div>
          </div>
        ))}
      </div>
      <div className="algorithm-summary">
        <Activity size={18} />
        <p>
          {controls.depth > 0.7
            ? 'Favoring technical depth. '
            : controls.depth < 0.3
              ? 'Favoring accessible introductions. '
              : 'Balancing depth and accessibility. '}
          {controls.exploration > 0.6
            ? 'Making more room outside your interests. '
            : 'Keeping your interests in focus. '}
          {controls.recency > 0.7
            ? 'Prioritizing recent releases. '
            : 'Allowing timeless content. '}
          Unknown metadata stays neutral.
        </p>
      </div>
      <form
        className="save-preset"
        onSubmit={(e) => {
          e.preventDefault();
          if (name.trim()) {
            savePreset(name.trim().slice(0, 40));
            setName('');
            notify('Algorithm preset saved on this device.');
          }
        }}
      >
        <input
          aria-label="Preset name"
          placeholder="Name your preset"
          value={name}
          maxLength={40}
          onChange={(e) => setName(e.target.value)}
        />
        <Button variant="outline" type="submit" disabled={!name.trim()}>
          <Plus size={15} />
          Save preset
        </Button>
      </form>
      <button
        className="text-button reset"
        onClick={() => applyPreset('Balanced', { ...defaults })}
      >
        <RotateCcw size={14} />
        Reset algorithm
      </button>
    </div>
  );
}

export function Lab({ request, notify }: { request: unknown; notify: (s: string) => void }) {
  const [diagnostics, setDiagnostics] = useState(false);
  const evaluation = useQuery({
    queryKey: ['evaluation', request],
    queryFn: () =>
      api<{
        results: {
          strategy: string;
          ranking: { id: string; title: string; score: number }[];
          metrics: Record<string, number | null>;
        }[];
        note: string;
        judgments: number;
      }>('/evaluate', request),
    enabled: diagnostics,
  });
  return (
    <>
      <div className="page-heading">
        <div>
          <h1>Your feed. Your formula.</h1>
          <p>Choose what deserves your attention. See exactly how it gets there.</p>
        </div>
        <FlaskConical size={32} strokeWidth={1.3} />
      </div>
      <div className="lab-layout">
        <section className="lab-controls">
          <h2>Algorithm controls</h2>
          <AlgorithmControls notify={notify} />
        </section>
        <aside className="lab-notes">
          <h2>Built to be understood</h2>
          <p>
            Open Algo combines normalized features in a weighted model, then balances the feed with
            diversity reranking.
          </p>
          <code>score = Σ weight × feature</code>
          <dl>
            <dt>Explicit over implicit</dt>
            <dd>Your feedback changes the ranking. A click alone does not.</dd>
            <dt>Room for discovery</dt>
            <dd>Exploration reserves a deterministic share of results outside your interests.</dd>
            <dt>Honest uncertainty</dt>
            <dd>Estimates are labeled. Missing data gets a neutral default.</dd>
            <dt>Local by default</dt>
            <dd>Interests, saved videos and presets stay in your browser.</dd>
          </dl>
          <Button variant="outline" onClick={() => setDiagnostics(!diagnostics)}>
            {diagnostics ? 'Hide diagnostics' : 'Compare ranking strategies'}
            <GitFork size={16} />
          </Button>
          <a href={`${API}/api/docs`} target="_blank" rel="noreferrer" className="text-button">
            Read the API documentation <ArrowUpRight size={14} />
          </a>
        </aside>
      </div>
      {diagnostics && (
        <section className="diagnostics">
          <h2>Same catalog. Different priorities.</h2>
          {evaluation.isPending ? (
            <p>Comparing strategies…</p>
          ) : evaluation.error ? (
            <p role="alert">{evaluation.error.message}</p>
          ) : (
            <>
              <p className="muted">{evaluation.data?.note}</p>
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>Strategy</th>
                      <th>Precision@10</th>
                      <th>NDCG@10</th>
                      <th>Coverage</th>
                      <th>List diversity</th>
                      <th>Creator diversity</th>
                    </tr>
                  </thead>
                  <tbody>
                    {evaluation.data?.results.map((r) => (
                      <tr key={r.strategy}>
                        <th>{r.strategy}</th>
                        {[
                          'precisionAtK',
                          'ndcgAtK',
                          'catalogCoverage',
                          'intraListDiversity',
                          'creatorDiversity',
                        ].map((k) => (
                          <td key={k}>
                            {r.metrics[k] === null ? 'No judgments' : r.metrics[k]?.toFixed(3)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="ranking-comparison">
                {evaluation.data?.results.map((r) => (
                  <div key={r.strategy}>
                    <h3>{r.strategy}</h3>
                    <ol>
                      {r.ranking.slice(0, 5).map((v) => (
                        <li key={v.id}>
                          {v.title}
                          <span>{v.score.toFixed(3)}</span>
                        </li>
                      ))}
                    </ol>
                  </div>
                ))}
              </div>
            </>
          )}
        </section>
      )}
    </>
  );
}
