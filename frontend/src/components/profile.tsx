'use client';
import { API, api, topicNames, type Profile } from '@/lib/api';
import { feedbackLabels } from '@/lib/feedback';
import { useStore } from '@/lib/store';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  ArrowUpRight,
  Check,
  CheckCircle2,
  Download,
  LoaderCircle,
  Moon,
  Plus,
  Settings2,
  Sun,
  Trash2,
  Upload,
} from 'lucide-react';
import Link from 'next/link';
import { useRef, useState } from 'react';
import { Button } from './ui/button';
export function ProfileEditor({ notify }: { notify: (s: string) => void }) {
  const { profile, setProfile, toggleTopic } = useStore(),
    fileRef = useRef<HTMLInputElement>(null);
  const importProfile = useMutation({
    mutationFn: (p: unknown) => api<{ profile: Profile }>('/profile/validate', p),
    onSuccess: (d) => {
      setProfile(d.profile);
      notify('Interest profile imported.');
    },
    onError: (e) => notify(e.message),
  });
  function exportProfile() {
    const blob = new Blob([JSON.stringify(profile, null, 2)], { type: 'application/json' }),
      url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'open-algo-profile.json';
    a.click();
    URL.revokeObjectURL(url);
    notify('Interest profile exported.');
  }
  return (
    <div className="profile-editor">
      <p className="muted">
        Tell Open Algo what you want to learn. No account, no invisible tracking.
      </p>
      <label className="toggle-row">
        <div>
          <strong>Personalized recommendations</strong>
          <p>Use your explicit interests, saves and feedback.</p>
        </div>
        <input
          type="checkbox"
          checked={profile.personalized}
          onChange={(e) => setProfile({ ...profile, personalized: e.target.checked })}
        />
      </label>
      <h3>Your topics</h3>
      <div className="interest-topics">
        {topicNames.map((t) => (
          <button
            key={t}
            className={(profile.topics[t] ?? 0) > 0 ? 'selected' : ''}
            aria-pressed={(profile.topics[t] ?? 0) > 0}
            onClick={() => toggleTopic(t)}
          >
            {(profile.topics[t] ?? 0) > 0 ? <Check size={15} /> : <Plus size={15} />}
            {t}
          </button>
        ))}
      </div>
      <div className="profile-preferences">
        <label>
          Preferred difficulty{' '}
          <input
            aria-label="Preferred difficulty"
            type="range"
            min={0}
            max={100}
            value={profile.preferredDifficulty * 100}
            onChange={(e) =>
              setProfile({ ...profile, preferredDifficulty: Number(e.target.value) / 100 })
            }
          />
        </label>
        <label>
          Preferred duration{' '}
          <input
            aria-label="Preferred duration"
            type="range"
            min={0}
            max={100}
            value={profile.preferredDuration * 100}
            onChange={(e) =>
              setProfile({ ...profile, preferredDuration: Number(e.target.value) / 100 })
            }
          />
        </label>
      </div>
      <div className="profile-summary">
        <div>
          <strong>{profile.saved.length}</strong>
          <span>saved resources</span>
        </div>
        <div>
          <strong>{profile.feedback.length}</strong>
          <span>explicit signals</span>
        </div>
        <div>
          <strong>{profile.explored.length}</strong>
          <span>explored subjects</span>
        </div>
      </div>
      <div className="button-row">
        <Button variant="outline" onClick={exportProfile}>
          <Download size={16} />
          Export JSON
        </Button>
        <Button
          variant="outline"
          disabled={importProfile.isPending}
          onClick={() => fileRef.current?.click()}
        >
          <Upload size={16} />
          Import JSON
        </Button>
        <input
          ref={fileRef}
          hidden
          type="file"
          accept="application/json,.json"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            if (file.size > 200000) {
              notify('Profile is too large. Maximum size is 200 KB.');
              return;
            }
            try {
              importProfile.mutate(JSON.parse(await file.text()));
            } catch {
              notify('That file is not valid JSON.');
            }
            e.target.value = '';
          }}
        />
      </div>
      <button
        className="text-button danger"
        onClick={() => {
          setProfile({ ...profile, feedback: [], explored: [] });
          notify('Feedback and explored history cleared.');
        }}
      >
        <Trash2 size={14} />
        Clear feedback history
      </button>
      <p className="caption">
        Profiles are stored on this device. Ranking requests send your preferences to your own API.
        Your viewing history is never sent to an AI provider.
      </p>
      {profile.feedback.length > 0 && (
        <details>
          <summary>Inspect your explicit feedback</summary>
          <ul className="feedback-history">
            {profile.feedback.map((f) => (
              <li key={f.id}>
                <code>{f.id}</code>
                <span>{feedbackLabels[f.kind]}</span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

export function Settings({ notify }: { notify: (s: string) => void }) {
  const { reset, theme, setTheme } = useStore(),
    [confirm, setConfirm] = useState(false),
    [token, setToken] = useState(''),
    [urls, setUrls] = useState(''),
    [source, setSource] = useState('youtube'),
    [license, setLicense] = useState(''),
    [sourceURL, setSourceURL] = useState('');
  const health = useQuery({
    queryKey: ['health'],
    queryFn: () => api<{ catalogSize: number; embeddings: boolean }>('/health'),
  });
  const sourceStatus = useQuery({
    queryKey: ['sources-settings', health.data?.catalogSize],
    queryFn: () => api<import('@/lib/api').SourceCatalog>('/sources'),
    refetchInterval: 5000,
  });
  const ingest = useMutation({
    mutationFn: async () => {
      const records = urls.split(/[\s,]+/).filter(Boolean);
      const body =
        source === 'youtube'
          ? { source, urls: records }
          : source === 'hackernews'
            ? { source, limit: 50 }
            : {
                source,
                dataset: {
                  sourceUrl: sourceURL,
                  license,
                  records: records.map((url) => ({ url })),
                },
              };
      const response = await fetch(`${API}/api/admin/ingest`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(120000),
      });
      const d = await response.json();
      if (!response.ok) throw new Error(d.error ?? 'Import failed.');
      return d as { imported: number };
    },
    onSuccess: (d) => {
      notify(`Imported ${d.imported} real video records.`);
      health.refetch();
    },
    onError: (e) => notify(e.message),
  });
  return (
    <>
      <div className="page-heading">
        <div>
          <h1>Make it yours.</h1>
          <p>Your preferences, your data, your infrastructure.</p>
        </div>
        <Settings2 size={30} strokeWidth={1.3} />
      </div>
      <div className="settings-layout">
        <section>
          <h2>Interest profile</h2>
          <ProfileEditor notify={notify} />
          <h2>Appearance</h2>
          <div className="button-row">
            <Button
              variant={theme === 'dark' ? 'default' : 'outline'}
              onClick={() => setTheme('dark')}
            >
              <Moon size={16} />
              Dark
            </Button>
            <Button
              variant={theme === 'light' ? 'default' : 'outline'}
              onClick={() => setTheme('light')}
            >
              <Sun size={16} />
              Light
            </Button>
          </div>
          <h2>Delete local data</h2>
          <p className="muted">
            Remove preferences, saved resources, presets, learning paths and feedback from this
            browser.
          </p>
          {!confirm ? (
            <Button variant="outline" onClick={() => setConfirm(true)}>
              <Trash2 size={15} />
              Delete my data
            </Button>
          ) : (
            <div className="delete-confirm">
              <p>This clears all your local Open Algo data.</p>
              <Button
                onClick={() => {
                  reset();
                  setConfirm(false);
                  notify('Local data cleared.');
                }}
              >
                Delete all local data
              </Button>
              <Button variant="ghost" onClick={() => setConfirm(false)}>
                Cancel
              </Button>
            </div>
          )}
        </section>
        <aside className="catalog-settings">
          <h2>Your catalog</h2>
          <div className="service-status">
            <span className={health.isSuccess ? 'status-dot' : 'status-dot offline'} />
            {health.isSuccess
              ? 'Worker connected'
              : health.isPending
                ? 'Connecting…'
                : 'API unavailable'}
            <strong>{health.data?.catalogSize ?? '—'} items</strong>
          </div>
          <p className="muted">
            {health.data?.embeddings
              ? 'Workers AI embeddings enabled.'
              : 'Keyword retrieval enabled. Configure Workers AI for semantic search.'}
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              ingest.mutate();
            }}
          >
            <label htmlFor="source">Import source</label>
            <select id="source" value={source} onChange={(e) => setSource(e.target.value)}>
              <option value="youtube">YouTube URLs or IDs</option>
              <option value="hackernews">Hacker News top stories</option>
              <option value="hackertube">HackerTube mapped dataset</option>
            </select>
            {source !== 'hackernews' && (
              <>
                <label htmlFor="urls">Video URLs or IDs (up to 25)</label>
                <textarea
                  id="urls"
                  rows={5}
                  value={urls}
                  onChange={(e) => setUrls(e.target.value)}
                  placeholder="Paste real YouTube URLs, one per line"
                  required
                />
              </>
            )}
            {source === 'hackertube' && (
              <>
                <label htmlFor="source-url">Original dataset URL</label>
                <input
                  id="source-url"
                  type="url"
                  value={sourceURL}
                  onChange={(e) => setSourceURL(e.target.value)}
                  required
                />
                <label htmlFor="license">Dataset license or permission</label>
                <input
                  id="license"
                  value={license}
                  onChange={(e) => setLicense(e.target.value)}
                  required
                />
              </>
            )}
            <label htmlFor="admin-token">Admin token</label>
            <input
              id="admin-token"
              type="password"
              autoComplete="off"
              value={token}
              onChange={(e) => setToken(e.target.value)}
              placeholder="From backend/.dev.vars"
              required
            />
            <p className="caption">Used for this request only. Never stored in your profile.</p>
            <Button disabled={ingest.isPending || !token} type="submit">
              {ingest.isPending ? (
                <LoaderCircle size={16} className="spin" />
              ) : (
                <Upload size={16} />
              )}{' '}
              {ingest.isPending ? 'Importing real metadata…' : 'Import catalog'}
            </Button>
            {ingest.isSuccess && (
              <p className="import-result">
                <CheckCircle2 size={16} />
                {ingest.data.imported} records imported. <Link href="/">Explore now</Link>
              </p>
            )}
            {ingest.error && (
              <p className="inline-error" role="alert">
                {ingest.error.message}
              </p>
            )}
          </form>
          <section className="source-status-list">
            <h3>Automatic discovery sources</h3>
            <p className="caption">
              Publisher feeds refresh hourly. YouTube API searches refresh every six hours with a
              shared limit of 60 searches per UTC day. Articles show public publisher feed text.
            </p>
            <p className="caption">
              YouTube API:{' '}
              {sourceStatus.data?.youtubeReady
                ? 'Connected · broader educational discovery enabled'
                : 'Not configured · add YOUTUBE_API_KEY to backend/.dev.vars and restart the backend'}
            </p>
            {sourceStatus.data?.sources.map((source) => (
              <div className="source-status-row" key={source.id}>
                <div>
                  <strong>{source.name}</strong>
                  <small>
                    {source.kind}
                    {source.type === 'youtube-search' && !sourceStatus.data?.youtubeReady
                      ? ' · Needs YouTube API key'
                      : ''}
                    {source.refresh?.status === 'failed'
                      ? ' · Publisher unavailable; retry scheduled'
                      : source.refresh?.status === 'running'
                        ? ' · Updating…'
                        : ''}
                  </small>
                </div>
                <span>{source.refresh?.imported ?? 0} items</span>
              </div>
            ))}
          </section>
          <h3>Before importing</h3>
          <p className="caption">
            Without a YouTube API key, oEmbed supplies verified titles, creators and thumbnails.
            Duration, publication date and descriptions remain unknown. Dataset imports require you
            to confirm applicable licensing. HN imports may return zero videos.
          </p>
          <div className="settings-links">
            <a href={`${API}/api/docs`} target="_blank" rel="noreferrer">
              API reference <ArrowUpRight size={15} />
            </a>
            <a href="https://www.youtube.com/t/terms" target="_blank" rel="noreferrer">
              YouTube Terms of Service <ArrowUpRight size={15} />
            </a>
            <a href="https://policies.google.com/privacy" target="_blank" rel="noreferrer">
              Google Privacy Policy <ArrowUpRight size={15} />
            </a>
          </div>
        </aside>
      </div>
    </>
  );
}
