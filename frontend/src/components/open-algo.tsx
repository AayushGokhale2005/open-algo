'use client';
import {
  api,
  topicNames,
  type Feed,
  type Profile,
  type Ranked,
  type Strategy,
  type Topic,
} from '@/lib/api';
import { keepPreviousData } from '@tanstack/react-query';
import { previewRanking } from '@/lib/ranking-preview';
import { sourceNames } from '@/lib/content';
import type { CatalogHealth, SourceCatalog, RecommendationRequest, ContentKind } from '@/lib/api';
import { useStore } from '@/lib/store';
import { QueryClient, QueryClientProvider, useMutation, useQuery } from '@tanstack/react-query';
import {
  Activity,
  BookOpen,
  GraduationCap,
  LoaderCircle,
  AlertCircle,
  ArrowRight,
  ArrowUpRight,
  Bookmark,
  CheckCheck,
  ChevronDown,
  Compass,
  Home,
  Info,
  Layers3,
  Menu,
  Moon,
  Network,
  Plus,
  RotateCcw,
  Search,
  Settings2,
  SlidersHorizontal,
  Sun,
  UserRound,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { AlgorithmControls, Lab } from './algorithm';
import { KnowledgeGraph, Paths, Topics } from './explore';
import { ProfileEditor, Settings } from './profile';
import { Button } from './ui/button';
import { Panel } from './ui/dialog';
import { Explanation, VideoCard, VideoDetail } from './videos';
const nav = [
  { href: '/', label: 'Home', icon: Home },
  { href: '/for-you', label: 'For You', icon: Compass },
  { href: '/topics', label: 'Explore', icon: Compass },
  { href: '/articles', label: 'Articles', icon: BookOpen },
  { href: '/courses', label: 'Courses', icon: GraduationCap },
  { href: '/paths', label: 'Learning Paths', icon: Layers3 },
  { href: '/graph', label: 'Graph', icon: Network },
  { href: '/lab', label: 'Algorithm Lab', icon: Activity },
  { href: '/saved', label: 'Saved', icon: Bookmark },
];
const topicLabels: Record<string, string> = {
  'Machine Learning': 'AI',
  'Systems Programming': 'Systems',
};
export function OpenAlgo() {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: { queries: { retry: 1, staleTime: 30000, refetchOnWindowFocus: false } },
      }),
  );
  return (
    <QueryClientProvider client={client}>
      <Shell />
    </QueryClientProvider>
  );
}
const contentTabs: { href: string; label: string; kind?: ContentKind }[] = [
  { href: '/', label: 'Home', kind: 'video' },
  { href: '/videos', label: 'Videos', kind: 'video' },
  { href: '/articles', label: 'Articles', kind: 'article' },
  { href: '/courses', label: 'Courses', kind: 'course' },
  { href: '/papers', label: 'Papers', kind: 'paper' },
  { href: '/repositories', label: 'Repositories', kind: 'repository' },
];
function Shell() {
  const path = usePathname(),
    router = useRouter(),
    params = useSearchParams(),
    searchRef = useRef<HTMLInputElement>(null);
  const detailPrefix = path.match(/^\/(?:video|read|course|repository|podcast)\//)?.[0];
  const [query, setQuery] = useState(params.get('q') ?? ''),
    [menu, setMenu] = useState(false),
    [algorithm, setAlgorithm] = useState(false),
    [profilePanel, setProfilePanel] = useState(false),
    [explain, setExplain] = useState<Ranked | null>(null),
    [toast, setToast] = useState(''),
    [ready, setReady] = useState(false);
  const { profile, controls, theme, setTheme, preset, strategy } = useStore();
  const [savedCollection, setSavedCollection] = useState('All'),
    [newCollection, setNewCollection] = useState('');
  const [sourceProvider, setSourceProvider] = useState('all'),
    [page, setPage] = useState(0);
  const kind = contentTabs.find((tab) => tab.href === path)?.kind;
  useEffect(() => setSourceProvider('all'), [kind]);
  const [topic, setTopic] = useState('All'),
    [section, setSection] = useState('All discoveries');
  const topics = useQuery({ queryKey: ['topics'], queryFn: () => api<Topic[]>('/topics') });
  const health = useQuery({
    queryKey: ['health'],
    queryFn: () => api<CatalogHealth>('/health'),
    refetchInterval: (query) => (query.state.data?.discovery?.refreshing ? 1500 : 15000),
    refetchOnWindowFocus: true,
  });
  const sourceCatalog = useQuery({
    queryKey: ['sources', health.data?.catalogRevision],
    queryFn: () => api<SourceCatalog>('/sources'),
  });
  useEffect(() => {
    setReady(true);
  }, []);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        searchRef.current?.focus();
      }
      if (e.key === 'Escape') setMenu(false);
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(''), 4500);
    return () => clearTimeout(timer);
  }, [toast]);
  const request: RecommendationRequest = useMemo(
    () => ({
      query: params.get('q') ?? '',
      topic: topic === 'All' ? undefined : topic,
      controls,
      profile,
      strategy,
      kind,
      providers: sourceProvider === 'all' ? [] : [sourceProvider],
      collection:
        (
          {
            'All discoveries': 'all',
            'Hidden gems': 'hidden-gems',
            'Deep dives': 'deep-dives',
            'Something new': 'new',
            'Community discoveries': 'community',
          } as const
        )[section as 'All discoveries'] ?? 'all',
      offset: page * 24,
      limit: 24,
    }),
    [params, topic, controls, profile, strategy, kind, sourceProvider, page, section],
  );
  useEffect(
    () => setPage(0),
    [
      params,
      topic,
      controls,
      profile,
      strategy,
      kind,
      sourceProvider,
      section,
      health.data?.catalogRevision,
    ],
  );
  const [debounced, setDebounced] = useState(request);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(request), 120);
    return () => clearTimeout(t);
  }, [request]);
  const showFeed = [
    '/',
    '/videos',
    '/articles',
    '/courses',
    '/papers',
    '/repositories',
    '/for-you',
    '/saved',
    '/search',
    '/lab',
  ].includes(path);
  const endpoint = path === '/saved' ? '/saved' : '/recommendations';
  const feed = useQuery({
    queryKey: ['feed', endpoint, debounced, health.data?.catalogRevision],
    queryFn: ({ signal }) => api<Feed>(endpoint, debounced, signal),
    placeholderData: keepPreviousData,
    refetchInterval: (query) => (query.state.data?.discovery?.refreshing ? 1500 : false),
    refetchOnMount: 'always',
    enabled: ready && showFeed,
  });
  const refresh = useMutation({
    mutationFn: () => api<{ scheduled: number }>('/discovery/refresh', request),
    onSuccess: () => {
      health.refetch();
      feed.refetch();
    },
    onError: (error) => setToast(error.message),
  });
  const feedback = useMutation({
    scope: { id: 'interest-feedback' },
    mutationFn: ({ id, kind }: { id: string; kind: Profile['feedback'][number]['kind'] }) =>
      api<{ profile: Profile }>('/feedback', {
        profile: useStore.getState().profile,
        feedback: { id, kind },
      }),
    onSuccess: (data) => {
      useStore.getState().setProfile(data.profile);
      setToast('Feedback saved. Your recommendations are updating.');
    },
    onError: (error) => setToast(error.message),
  });
  function search(e: FormEvent) {
    e.preventDefault();
    setTopic('All');
    router.push(query.trim() ? `/search?q=${encodeURIComponent(query.trim())}` : '/');
  }
  function navigate() {
    setMenu(false);
    setTopic('All');
    setSection('All discoveries');
    setSourceProvider('all');
    setPage(0);
  }
  const videoActions = {
    onExplain: setExplain,
    onFeedback: (id: string, kind: Profile['feedback'][number]['kind']) =>
      feedback.mutate({ id, kind }),
    notify: setToast,
  };
  const preview = useMemo(
    () => previewRanking(feed.data, request, path === '/saved'),
    [feed.data, request, path],
  );
  let videos = preview ?? feed.data?.videos ?? [];
  if (path === '/saved') {
    videos = videos.filter((r) => profile.saved.includes(r.content.id));
    if (savedCollection !== 'All')
      videos = videos.filter((r) =>
        (profile.collections?.[savedCollection] ?? []).includes(r.content.id),
      );
  }
  const title =
    path === '/for-you'
      ? 'For You'
      : path === '/saved'
        ? 'Saved resources'
        : path === '/articles'
          ? 'Articles'
          : path === '/courses'
            ? 'Courses'
            : path === '/videos'
              ? 'Videos'
              : path === '/papers'
                ? 'Papers'
                : path === '/repositories'
                  ? 'Repositories'
                  : path === '/search'
                    ? `Results for “${params.get('q') ?? ''}”`
                    : undefined;
  return (
    <>
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <header className="topbar">
        <div className="brand-area">
          <button
            className="icon-button mobile-menu"
            aria-label="Open navigation"
            onClick={() => setMenu(!menu)}
          >
            <Menu size={22} />
          </button>
          <Link href="/" className="wordmark" onClick={navigate} aria-label="Open Algo home">
            <svg
              className="brand-symbol"
              viewBox="40 455 315 345"
              aria-hidden="true"
              width="47"
              height="52"
            >
              <image href="/brand/open-algo-transparent.png" width="1254" height="1254" />
            </svg>
            <svg
              className="brand-lettering"
              viewBox="377 535 850 190"
              aria-hidden="true"
              width="130"
              height="30"
            >
              <image href="/brand/open-algo-transparent.png" width="1254" height="1254" />
            </svg>
          </Link>
        </div>
        <form className="search" onSubmit={search}>
          <Search size={22} />
          <input
            aria-label="Search learning resources"
            ref={searchRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search videos, articles, courses, or ask a question…"
          />
          <kbd>⌘ K</kbd>
          {query && (
            <button type="button" aria-label="Clear search" onClick={() => setQuery('')}>
              <X size={16} />
            </button>
          )}
        </form>
        <div className="top-actions">
          <button
            className="icon-button"
            aria-label="Algorithm controls"
            title="Algorithm controls"
            onClick={() => setAlgorithm(true)}
          >
            <SlidersHorizontal size={21} />
          </button>
          <button
            className="icon-button theme-toggle"
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
          >
            {theme === 'dark' ? <Sun size={21} /> : <Moon size={21} />}
          </button>
          <button
            className="profile-button"
            aria-label="Your interest profile"
            onClick={() => setProfilePanel(true)}
          >
            <UserRound size={24} />
          </button>
        </div>
      </header>
      {menu && (
        <button
          className="nav-backdrop"
          aria-label="Close navigation"
          onClick={() => setMenu(false)}
        />
      )}
      <aside className={`sidebar ${menu ? 'sidebar-open' : ''}`}>
        <nav aria-label="Main navigation">
          {nav.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              className={`nav-link ${path === n.href ? 'active' : ''}`}
              onClick={navigate}
            >
              <n.icon size={21} />
              <span>{n.label}</span>
              {n.href === '/saved' && profile.saved.length > 0 && (
                <span className="nav-count">{profile.saved.length}</span>
              )}
            </Link>
          ))}
        </nav>
        <div className="sidebar-topics">
          <h2>Topics</h2>
          <button
            className={topic === 'All' ? 'topic-active' : ''}
            onClick={() => {
              setTopic('All');
              router.push('/');
              setMenu(false);
            }}
          >
            All topics
          </button>
          {topicNames.slice(0, 7).map((t) => (
            <button
              key={t}
              className={topic === t ? 'topic-active' : ''}
              onClick={() => {
                setTopic(t);
                router.push('/');
                setMenu(false);
              }}
            >
              {topicLabels[t] ?? t}
            </button>
          ))}
          <Link href="/topics" onClick={navigate}>
            More <ChevronDown size={16} />
          </Link>
        </div>
        <div className="sidebar-bottom">
          <Link
            className={`nav-link ${path === '/settings' ? 'active' : ''}`}
            href="/settings"
            onClick={navigate}
          >
            <Settings2 size={21} />
            Settings
          </Link>
          <span className="local-note">
            <span />
            Your algorithm. Your rules.
          </span>
        </div>
      </aside>
      <main id="main" className="main">
        {showFeed && path !== '/lab' && (
          <>
            <div className="content-navigation">
              <nav aria-label="Content types">
                {contentTabs.map((tab) => (
                  <Link
                    key={tab.href}
                    href={tab.href}
                    className={path === tab.href ? 'selected' : ''}
                    onClick={navigate}
                  >
                    {tab.label}
                  </Link>
                ))}
              </nav>
              <div className="feed-filters">
                <label className="source-filter">
                  <span>Topic</span>
                  <select
                    aria-label="Filter by topic"
                    value={topic}
                    onChange={(e) => setTopic(e.target.value)}
                  >
                    <option value="All">All topics</option>
                    {topicNames.map((t) => (
                      <option value={t} key={t}>
                        {topicLabels[t] ?? t}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="source-filter">
                  <span>Source</span>
                  <select
                    aria-label="Filter by source"
                    value={sourceProvider}
                    onChange={(e) => setSourceProvider(e.target.value)}
                  >
                    <option value="all">All sources</option>
                    {[
                      ...new Set(
                        sourceCatalog.data?.sources
                          .filter((s) => !kind || s.kind === kind)
                          .map((s) => s.provider) ?? [],
                      ),
                    ].map((provider) => (
                      <option value={provider} key={provider}>
                        {sourceNames[provider] ?? provider}
                      </option>
                    ))}
                  </select>
                </label>
                {path === '/' && (
                  <>
                    <label className="source-filter">
                      <span>View</span>
                      <select
                        aria-label="Discovery view"
                        value={section}
                        onChange={(e) => setSection(e.target.value)}
                      >
                        {[
                          'All discoveries',
                          'Hidden gems',
                          'Deep dives',
                          'Something new',
                          'Community discoveries',
                        ].map((s) => (
                          <option value={s} key={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </label>
                    <button className="algorithm-indicator" onClick={() => setAlgorithm(true)}>
                      <Activity size={15} />
                      {preset}
                      <ChevronDown size={13} />
                    </button>
                  </>
                )}
              </div>
            </div>
            {title && (
              <div className="page-heading">
                <div>
                  <h1>{title}</h1>
                  <p>
                    {path === '/saved'
                      ? 'Your personal library, stored on this device.'
                      : path === '/for-you'
                        ? 'Built around what you explicitly want to learn.'
                        : `${feed.data?.candidates ?? 0} learning resources in the current candidate set.`}
                  </p>
                </div>
                {path === '/for-you' && (
                  <Button variant="outline" onClick={() => setProfilePanel(true)}>
                    Edit interests <Settings2 size={15} />
                  </Button>
                )}
              </div>
            )}
            {path === '/saved' && (
              <div className="saved-collections">
                <div className="collection-list">
                  <button
                    className={savedCollection === 'All' ? 'selected' : ''}
                    onClick={() => setSavedCollection('All')}
                  >
                    All saved
                  </button>
                  {Object.keys(profile.collections ?? {}).map((name) => (
                    <div className="collection-item" key={name}>
                      <button
                        className={savedCollection === name ? 'selected' : ''}
                        onClick={() => setSavedCollection(name)}
                      >
                        {name} <span>{profile.collections[name].length}</span>
                      </button>
                      <button
                        aria-label={`Delete collection ${name}`}
                        onClick={() => {
                          useStore.getState().removeCollection(name);
                          if (savedCollection === name) setSavedCollection('All');
                        }}
                      >
                        <X size={13} />
                      </button>
                    </div>
                  ))}
                </div>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (newCollection.trim()) {
                      useStore.getState().createCollection(newCollection.trim());
                      setSavedCollection(newCollection.trim());
                      setNewCollection('');
                    }
                  }}
                >
                  <input
                    aria-label="New collection name"
                    value={newCollection}
                    onChange={(e) => setNewCollection(e.target.value)}
                    placeholder="New collection"
                    maxLength={60}
                  />
                  <Button
                    variant="outline"
                    type="submit"
                    disabled={
                      !newCollection.trim() || Object.keys(profile.collections ?? {}).length >= 30
                    }
                  >
                    <Plus size={14} />
                    Create
                  </Button>
                </form>
              </div>
            )}
            <div className="ranking-status" role="status" aria-live="polite">
              <span>
                {preview
                  ? 'Live preview · syncing ranking…'
                  : feed.isFetching
                    ? 'Updating recommendations…'
                    : `${feed.data?.total ?? feed.data?.candidates ?? 0} matching resources · ${health.data?.catalogSize ?? 0} in your catalog`}
              </span>
              <div>
                {health.data?.discovery?.refreshing && (
                  <span>
                    <LoaderCircle size={13} className="spin" />
                    Finding new resources…
                  </span>
                )}
                <button onClick={() => refresh.mutate()} disabled={refresh.isPending}>
                  Refresh discoveries
                </button>
              </div>
            </div>
            <FeedState
              loading={!ready || feed.isPending}
              error={feed.error?.message}
              retry={() => feed.refetch()}
              empty={!videos.length}
              title={
                path === '/saved'
                  ? 'Your next great discovery belongs here'
                  : section === 'Hidden gems'
                    ? 'Channel size is not available yet'
                    : 'A little curiosity starts here'
              }
              description={
                path === '/saved'
                  ? 'Save resources with the bookmark button. Your library stays on this device.'
                  : section === 'Hidden gems'
                    ? 'Open Algo won’t guess which channels are small. Import verified channel-size metadata to populate this view.'
                    : health.data?.catalogSize
                      ? section === 'Deep dives'
                        ? 'No videos with a known duration of 30 minutes or more match these filters.'
                        : 'No videos match these filters. Try All or a broader search.'
                      : 'Finding learning resources from Khan Academy, MIT OpenCourseWare, Substack and other sources. Results will appear automatically.'
              }
              action={
                !health.data?.catalogSize ? (
                  <Link href="/settings" className="button button-primary">
                    Catalog settings <ArrowRight size={16} />
                  </Link>
                ) : undefined
              }
            >
              <div className="video-grid">
                {videos.map((r) => (
                  <VideoCard key={r.content.id} row={r} {...videoActions} />
                ))}
              </div>
              {videos.length > 0 && (
                <div className="feed-pagination">
                  <span>
                    {path === '/saved'
                      ? `${videos.length} saved resources`
                      : `Showing ${(feed.data?.offset ?? 0) + 1}–${(feed.data?.offset ?? 0) + videos.length} of ${feed.data?.total ?? feed.data?.candidates ?? videos.length}`}
                  </span>
                  {path !== '/saved' && (
                    <div>
                      <Button
                        variant="outline"
                        disabled={page === 0 || feed.isFetching}
                        onClick={() => {
                          setPage((p) => p - 1);
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                      >
                        Previous
                      </Button>
                      <Button
                        variant="outline"
                        disabled={!feed.data?.hasMore || feed.isFetching}
                        onClick={() => {
                          setPage((p) => p + 1);
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                      >
                        Next discoveries <ArrowRight size={14} />
                      </Button>
                    </div>
                  )}
                </div>
              )}
            </FeedState>
          </>
        )}
        {path === '/lab' && (
          <>
            <Lab request={debounced} notify={setToast} />
            <div className="section-heading">
              <h2>Your algorithm, in action</h2>
              <span>
                {preview
                  ? 'Live preview · syncing…'
                  : feed.isFetching
                    ? 'Updating ranking…'
                    : `${videos.length} recommendations`}
              </span>
            </div>
            <FeedState
              loading={feed.isPending}
              error={feed.error?.message}
              retry={() => feed.refetch()}
              empty={!videos.length}
              title="A ranking needs a real catalog"
              description="Import videos in Settings, then see every control change the ranking."
            >
              <div className="video-grid">
                {videos.map((r) => (
                  <VideoCard key={r.content.id} row={r} {...videoActions} />
                ))}
              </div>
            </FeedState>
          </>
        )}
        {path === '/topics' && (
          <Topics
            topics={topics.data ?? []}
            error={topics.error?.message}
            onSelect={(t) => {
              setTopic(t);
              router.push('/');
            }}
          />
        )}
        {path === '/graph' && <KnowledgeGraph {...videoActions} />}
        {path === '/paths' && <Paths notify={setToast} />}
        {path === '/settings' && <Settings notify={setToast} />}
        {detailPrefix && (
          <VideoDetail id={decodeURIComponent(path.slice(detailPrefix.length))} {...videoActions} />
        )}
        {!showFeed &&
          !['/topics', '/graph', '/paths', '/settings'].includes(path) &&
          !detailPrefix && (
            <div className="empty-state">
              <h1>Page not found</h1>
              <Link href="/">Return to discovery</Link>
            </div>
          )}
      </main>
      <Panel open={algorithm} onOpenChange={setAlgorithm} title="Your algorithm">
        <AlgorithmControls compact notify={setToast} />
        <Link
          href="/lab"
          className="button button-outline full-width"
          onClick={() => setAlgorithm(false)}
        >
          Open Algorithm Lab <ArrowUpRight size={16} />
        </Link>
      </Panel>
      <Panel open={profilePanel} onOpenChange={setProfilePanel} title="Your interests">
        <ProfileEditor notify={setToast} />
      </Panel>
      <Panel
        open={Boolean(explain)}
        onOpenChange={(v) => !v && setExplain(null)}
        title="Why this recommendation?"
      >
        {explain && <Explanation row={explain} />}
      </Panel>
      {toast && (
        <div className="toast" role="status">
          <Info size={17} />
          {toast}
          <button aria-label="Dismiss message" onClick={() => setToast('')}>
            <X size={16} />
          </button>
        </div>
      )}
    </>
  );
}
function FeedState({
  loading,
  error,
  retry,
  empty,
  title,
  description,
  action,
  children,
}: {
  loading: boolean;
  error?: string;
  retry: () => unknown;
  empty: boolean;
  title: string;
  description: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  if (loading)
    return (
      <div className="video-grid" aria-busy="true" aria-label="Loading videos">
        {Array.from({ length: 8 }, (_, i) => (
          <div className="skeleton-card" key={i}>
            <div />
            <span />
            <span />
          </div>
        ))}
      </div>
    );
  if (error)
    return (
      <div className="empty-state" role="alert">
        <AlertCircle size={32} />
        <h2>Couldn’t load your discoveries</h2>
        <p>
          {error.includes('fetch')
            ? 'The API is unavailable. Start the Worker and check NEXT_PUBLIC_API_URL.'
            : error}
        </p>
        <Button variant="outline" onClick={() => retry()}>
          Try again <RotateCcw size={16} />
        </Button>
      </div>
    );
  if (empty)
    return (
      <div className="empty-state">
        <Compass size={38} strokeWidth={1.2} />
        <h2>{title}</h2>
        <p>{description}</p>
        {action}
      </div>
    );
  return children;
}
