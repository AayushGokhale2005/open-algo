'use client';
import { actionLabel, kindNames, sourceName, youtubePlayable, resourceHref } from '@/lib/content';
import { api, type Content, type Profile, type Ranked } from '@/lib/api';
import { feedbackLabels } from '@/lib/feedback';
import { useStore } from '@/lib/store';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeft,
  ArrowUpRight,
  Bookmark,
  Check,
  ExternalLink,
  Info,
  MoreVertical,
  Play,
  Plus,
  ThumbsDown,
  ThumbsUp,
} from 'lucide-react';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { Button } from './ui/button';
import { Eye, BookOpen } from 'lucide-react';
export function VideoCard({
  row,
  onExplain,
  onFeedback,
  notify,
}: {
  row: Ranked;
  onExplain: (r: Ranked) => void;
  onFeedback: (id: string, kind: Profile['feedback'][number]['kind']) => void;
  notify: (s: string) => void;
}) {
  const v = row.content,
    { profile, toggleSave } = useStore(),
    [menu, setMenu] = useState(false),
    [failed, setFailed] = useState(false),
    ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!menu) return;
    const handler = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setMenu(false);
    };
    window.addEventListener('click', handler);
    return () => window.removeEventListener('click', handler);
  }, [menu]);
  const saved = profile.saved.includes(v.id);
  return (
    <article className={`video-card ${(v.kind ?? 'video') !== 'video' ? 'resource-card' : ''}`}>
      {(v.kind ?? 'video') !== 'video' && (
        <div className="resource-type">
          {kindNames[v.kind ?? 'video']}
          <span>{sourceName(v)}</span>
        </div>
      )}
      {(v.kind === 'article' || v.kind === 'course') && (
        <Link
          href={resourceHref(v)}
          className="resource-cover"
          aria-label={`Preview ${kindNames[v.kind].toLowerCase()}: ${v.title}`}
        >
          {v.thumbnail && !failed ? (
            <img
              src={v.thumbnail}
              alt=""
              loading="lazy"
              onError={() => setFailed(true)}
              referrerPolicy="no-referrer"
            />
          ) : (
            <div className="text-cover">
              <BookOpen size={20} />
              <p>{v.description || v.title}</p>
            </div>
          )}
          <span>
            <Eye size={14} />
            Preview {v.kind}
          </span>
        </Link>
      )}
      {(v.kind ?? 'video') === 'video' && (
        <Link
          href={resourceHref(v)}
          className="thumbnail"
          aria-label={`${actionLabel(v)}: ${v.title}`}
        >
          {v.thumbnail && !failed ? (
            <img
              src={v.thumbnail}
              alt=""
              loading="lazy"
              onError={() => setFailed(true)}
              referrerPolicy="no-referrer"
            />
          ) : (
            <div className="thumbnail-missing">
              <Play size={28} />
              <span>{sourceName(v)}</span>
            </div>
          )}
          {v.duration !== null && <span className="duration">{formatDuration(v.duration)}</span>}
          <span className="play-hover">
            <Play size={24} fill="currentColor" />
          </span>
        </Link>
      )}
      <div className="video-title-row">
        <Link href={resourceHref(v)}>
          <h2>{v.title}</h2>
        </Link>
        <div className="card-menu" ref={ref}>
          <button
            className="icon-button more-button"
            aria-label={`Actions for ${v.title}`}
            aria-expanded={menu}
            onClick={() => setMenu(!menu)}
          >
            <MoreVertical size={18} />
          </button>
          {menu && (
            <div className="dropdown">
              <button
                onClick={() => {
                  toggleSave(v.id);
                  setMenu(false);
                  notify(saved ? 'Removed from Saved.' : 'Saved to your library.');
                }}
              >
                <Bookmark size={15} />
                {saved ? 'Unsave' : 'Save'}
              </button>
              {Object.keys(profile.collections ?? {}).map((name) => (
                <button
                  key={name}
                  onClick={() => {
                    useStore.getState().toggleCollection(name, v.id);
                    setMenu(false);
                    notify(`Updated collection: ${name}`);
                  }}
                >
                  {(profile.collections[name] ?? []).includes(v.id) ? (
                    <Check size={15} />
                  ) : (
                    <Plus size={15} />
                  )}{' '}
                  {name}
                </button>
              ))}
              {Object.entries(feedbackLabels).map(([kind, label]) => (
                <button
                  key={kind}
                  onClick={() => {
                    onFeedback(v.id, kind as Profile['feedback'][number]['kind']);
                    setMenu(false);
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
      {(v.kind ?? 'video') !== 'video' &&
        (v.kind === 'article' || v.kind === 'course' ? (
          <details className="resource-preview">
            <summary>
              <Eye size={14} />
              Preview {v.kind}
            </summary>
            <p>{v.description || 'The publisher has not supplied an overview yet.'}</p>
            <Link href={resourceHref(v)}>
              {v.kind === 'article' ? 'Read in Open Algo' : 'View course details'}
              <ArrowUpRight size={14} />
            </Link>
          </details>
        ) : (
          <p className="reading-excerpt">{v.description.slice(0, 240)}</p>
        ))}
      <div className="creator-row">
        <span className="creator-avatar" aria-hidden="true">
          {v.creator.slice(0, 1)}
        </span>
        <div>
          <p>{v.creator}</p>
          <div className="video-metadata">
            {sourceName(v)} · {v.format ?? kindNames[v.kind ?? 'video']}
            {v.publishedAt && (
              <>
                {' '}
                <span>·</span> {new Date(v.publishedAt).getFullYear()}
              </>
            )}
          </div>
        </div>
        <button
          className={`save-button ${saved ? 'saved' : ''}`}
          aria-label={saved ? 'Unsave' : 'Save'}
          aria-pressed={saved}
          onClick={() => toggleSave(v.id)}
        >
          <Bookmark size={17} fill={saved ? 'currentColor' : 'none'} />
        </button>
      </div>
      <div className="recommendation-line">
        <button
          aria-label={`Why this recommendation? ${v.title}`}
          title="Why this recommendation?"
          onClick={() => onExplain(row)}
        >
          <Info size={13} />
          <span>
            {row.exploration
              ? 'Outside your usual interests'
              : v.evidence.length
                ? 'Community discovery'
                : (v.topics[0] ?? 'Why this recommendation?')}
          </span>
        </button>
      </div>
    </article>
  );
}
function formatDuration(n: number) {
  const h = Math.floor(n / 3600),
    m = Math.floor((n % 3600) / 60),
    s = Math.floor(n % 60);
  return h
    ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
    : `${m}:${String(s).padStart(2, '0')}`;
}

export function Explanation({ row }: { row: Ranked }) {
  return (
    <div className="explanation">
      <h2>{row.content.title}</h2>
      <p>{row.reason}</p>
      <div className="score-total">
        <span>Ranking score · {row.strategy}</span>
        <strong>{row.score.toFixed(3)}</strong>
      </div>
      <p className="caption">
        A relative ranking value, not a quality rating. The feature contributions below describe the
        hybrid model before feedback suppression. Baseline strategies use their named feature.
        Diversity reranking can change the final order.
      </p>
      {row.feedbackMultiplier < 1 && (
        <p className="caption">
          Explicit feedback suppression: ×{row.feedbackMultiplier}. This lowers already-known,
          irrelevant, or deferred videos.
        </p>
      )}
      <div className="feature-list">
        {Object.entries(row.breakdown).map(([key, f]) => (
          <div className="feature" key={key}>
            <div>
              <strong>
                {key === 'creators' ? 'Creator discovery' : key[0].toUpperCase() + key.slice(1)}
              </strong>
              <span>{(f.contribution * 100).toFixed(1)} pts</span>
            </div>
            <div className="feature-track">
              <span style={{ width: `${f.value * 100}%` }} />
            </div>
            <p>{f.evidence}</p>
            <small>
              Feature {f.value.toFixed(2)} × weight {f.weight.toFixed(3)}
            </small>
          </div>
        ))}
      </div>
      <p className="muted">Diversity adjustment: −{row.diversityPenalty.toFixed(3)}</p>
      <h3>What we don’t know</h3>
      <ul>
        {row.uncertainty.map((x) => (
          <li key={x}>{x}</li>
        ))}
      </ul>
      <SourceLinks video={row.content} />
    </div>
  );
}
function SourceLinks({ video }: { video: Content }) {
  return (
    <div className="source-links">
      <h3>Source evidence</h3>
      {[...video.evidence, ...video.provenance].map((e, i) => (
        <a href={safeURL(e.url)} target="_blank" rel="noreferrer" key={`${e.url}-${i}`}>
          {e.source}
          <ExternalLink size={13} />
          <span>{e.observedAt.slice(0, 10)}</span>
        </a>
      ))}
      {!video.evidence.length && (
        <p className="caption">No community endorsements recorded. We do not infer them.</p>
      )}
    </div>
  );
}
function safeURL(url: string) {
  try {
    const u = new URL(url);
    return ['http:', 'https:'].includes(u.protocol) ? u.toString() : undefined;
  } catch {
    return undefined;
  }
}

export function SimpleVideo({ video: v }: { video: Content }) {
  return (
    <Link href={resourceHref(v)} className="simple-video">
      {v.thumbnail && <img src={v.thumbnail} alt="" loading="lazy" />}
      <div>
        <h3>{v.title}</h3>
        <p>{v.creator}</p>
      </div>
      <ArrowUpRight size={16} />
    </Link>
  );
}

export function VideoDetail({
  id,
  onExplain,
  onFeedback,
  notify,
}: {
  id: string;
  onExplain: (r: Ranked) => void;
  onFeedback: (id: string, kind: Profile['feedback'][number]['kind']) => void;
  notify: (s: string) => void;
}) {
  const detail = useQuery({
    queryKey: ['video', id],
    queryFn: () =>
      api<{
        video: Content;
        related: Ranked[];
        reading?: { text: string; truncated: boolean } | null;
      }>('/videos/' + encodeURIComponent(id)),
  });
  const { profile, toggleSave } = useStore(),
    [player, setPlayer] = useState(false);
  if (detail.isPending) return <div className="empty-state">Loading resource…</div>;
  if (detail.error)
    return (
      <div className="empty-state">
        <h1>Content unavailable</h1>
        <p>{detail.error.message}</p>
        <Link href="/">Return to discoveries</Link>
      </div>
    );
  const v = detail.data.video,
    saved = profile.saved.includes(v.id);
  return (
    <div className="video-detail">
      <Link href="/" className="back-link">
        <ArrowLeft size={16} />
        Back to discoveries
      </Link>
      {youtubePlayable(v) ? (
        <>
          <div className="player">
            {player && youtubePlayable(v) ? (
              <iframe
                src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(v.externalId)}`}
                title={v.title}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
                referrerPolicy="strict-origin-when-cross-origin"
              />
            ) : (
              <button onClick={() => setPlayer(true)} aria-label="Load YouTube player">
                {v.thumbnail && <img src={v.thumbnail} alt="" />}
                <span>
                  <Play size={28} fill="currentColor" />
                  Play on YouTube
                </span>
              </button>
            )}
          </div>
          <p className="caption">
            Loading the player connects to YouTube. If the embed is unavailable,{' '}
            <a href={safeURL(v.url)} target="_blank" rel="noreferrer">
              watch directly on YouTube <ExternalLink size={12} />
            </a>
            .
          </p>
        </>
      ) : v.kind === 'article' ? (
        <div className="reader-source">
          <BookOpen size={17} />
          <span>{sourceName(v)}</span>
          <span>Read in Open Algo</span>
        </div>
      ) : (
        <section className="external-resource">
          <div>
            <span>{kindNames[v.kind ?? 'video']}</span>
            <strong>{sourceName(v)}</strong>
          </div>
          <h2>{v.title}</h2>
          <p>
            {v.kind === 'course'
              ? 'Explore the original course, lessons and learning materials on the publisher’s website.'
              : 'Open the original source for the complete resource.'}
          </p>
          <a
            href={safeURL(v.url)}
            target="_blank"
            rel="noreferrer"
            className="button button-primary"
          >
            {actionLabel(v)}
            <ExternalLink size={16} />
          </a>
        </section>
      )}
      <h1>{v.title}</h1>
      <div className="detail-actions">
        <div className="detail-creator">
          <span className="creator-avatar">{v.creator.slice(0, 1)}</span>
          <strong>{v.creator}</strong>
        </div>
        <Button variant="outline" onClick={() => toggleSave(v.id)}>
          <Bookmark size={16} fill={saved ? 'currentColor' : 'none'} />
          {saved ? 'Saved' : 'Save'}
        </Button>
        <Button variant="outline" onClick={() => onFeedback(v.id, 'more')}>
          <ThumbsUp size={16} />
          More like this
        </Button>
        <Button variant="ghost" onClick={() => onFeedback(v.id, 'less')}>
          <ThumbsDown size={16} />
          Less like this
        </Button>
        <select
          aria-label="More feedback"
          value=""
          onChange={(e) => {
            if (e.target.value)
              onFeedback(v.id, e.target.value as Profile['feedback'][number]['kind']);
          }}
        >
          <option value="">More feedback…</option>
          {Object.entries(feedbackLabels).map(([k, l]) => (
            <option value={k} key={k}>
              {l}
            </option>
          ))}
        </select>
      </div>
      <div className="detail-tags">
        {v.topics.map((t) => (
          <span key={t}>{t}</span>
        ))}
        {v.duration !== null && <span>{formatDuration(v.duration)}</span>}
        {v.publishedAt && <span>{new Date(v.publishedAt).toLocaleDateString()}</span>}
      </div>
      {v.kind === 'article' ? (
        <article className="article-reader" aria-label="Article text">
          {v.thumbnail && (
            <img className="reader-cover" src={v.thumbnail} alt="" referrerPolicy="no-referrer" />
          )}
          <p className="reader-notice">
            Public publisher feed · Read here without leaving Open Algo. The publisher may share an
            excerpt; subscriber-only text remains on the original site.
          </p>
          {(
            detail.data.reading?.text ||
            v.description ||
            'Article text is not available yet. Try refreshing discoveries.'
          )
            .split(/\n\s*\n/)
            .map((paragraph, index) => (
              <p key={index}>{paragraph}</p>
            ))}
          {detail.data.reading?.truncated && (
            <p className="reader-notice">
              This preview reaches Open Algo’s reading limit. Continue at the publisher for the
              rest.
            </p>
          )}
          <a className="reader-original" href={safeURL(v.url)} target="_blank" rel="noreferrer">
            Open original article
            <ExternalLink size={14} />
          </a>
        </article>
      ) : (
        <section className="description">
          <h2>{(v.kind ?? 'video') === 'video' ? 'About this video' : 'Course overview'}</h2>
          <p>{v.description || 'The metadata source did not supply a description.'}</p>
        </section>
      )}
      {v.kind !== 'article' && (
        <section className="analysis-section">
          <h2>
            Content analysis <span>Estimates</span>
          </h2>
          <p>
            {v.summary ??
              'No AI summary has been generated. Open Algo uses the available source metadata.'}
          </p>
          <dl>
            <dt>Difficulty</dt>
            <dd>
              {v.depth === null ? 'Unknown' : `${Math.round(v.depth * 100)}% — heuristic estimate`}
            </dd>
            <dt>Concepts</dt>
            <dd>{v.concepts.join(', ') || 'Not classified'}</dd>
            <dt>Prerequisites</dt>
            <dd>{v.prerequisites.join(', ') || 'Not assessed'}</dd>
          </dl>
          {v.estimates.map((e) => (
            <p className="caption" key={e}>
              {e}
            </p>
          ))}
        </section>
      )}
      <SourceLinks video={v} />
      <div className="section-heading">
        <h2>Keep exploring</h2>
      </div>
      <div className="video-grid">
        {detail.data.related.map((r) => (
          <VideoCard
            key={r.content.id}
            row={r}
            onExplain={onExplain}
            onFeedback={onFeedback}
            notify={notify}
          />
        ))}
      </div>
    </div>
  );
}
