'use client';

import { useState, useEffect, useCallback } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import Header from '@/components/Header';
import ArticleCard from '@/components/ArticleCard';

interface Article {
  _id: string;
  title: string;
  url: string;
  source: string;
  summary: string;
  publishedAt: string;
  topics: string[];
}

const ALL_TOPICS = [
  'All', 'Technology', 'AI', 'Business', 'Finance',
  'Politics', 'World', 'Health', 'Science', 'Green Energy',
  'Sports', 'Entertainment',
];

export default function DashboardPage() {
  const { data: session, status } = useSession();
  const router = useRouter();

  const [articles, setArticles] = useState<Article[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTopic, setActiveTopic] = useState('All');
  const [ingestLoading, setIngestLoading] = useState(false);
  const [lastIngest, setLastIngest] = useState<string | null>(null);

  // Redirect if not logged in
  useEffect(() => {
    if (status === 'unauthenticated') router.push('/login');
  }, [status, router]);

  const fetchFeed = useCallback(async (topic?: string) => {
    setLoading(true);
    try {
      const url = topic && topic !== 'All'
        ? `/api/articles/feed?topic=${encodeURIComponent(topic)}&limit=30`
        : '/api/articles/feed?limit=30';

      const res = await fetch(url);
      if (!res.ok) throw new Error('Failed to fetch feed');
      const data = await res.json();
      setArticles(data.articles ?? []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (status === 'authenticated') {
      fetchFeed(activeTopic !== 'All' ? activeTopic : undefined);
    }
  }, [status, activeTopic, fetchFeed]);

  async function logRead(articleId: string) {
    try {
      await fetch('/api/articles/read', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ articleId, timeSpent: 0 }),
      });
    } catch { /* silent */ }
  }

  async function triggerIngest() {
    setIngestLoading(true);
    try {
      const res = await fetch(
        `/api/ingest/run?secret=${process.env.NEXT_PUBLIC_INGEST_SECRET ?? ''}`,
        { method: 'POST' }
      );
      const data = await res.json();
      if (data.success) {
        setLastIngest(`Fetched ${data.summary.totalFetched}, added ${data.summary.totalInserted} new articles`);
        fetchFeed(activeTopic !== 'All' ? activeTopic : undefined);
      }
    } catch { /* silent */ }
    setIngestLoading(false);
  }

  if (status === 'loading') return null;

  const featured = articles[0];
  const secondary = articles.slice(1, 3);
  const rest = articles.slice(3);

  return (
    <>
      <Header />

      {/* Topic filter bar */}
      <div className="topic-bar">
        <div className="topic-bar-inner">
          {ALL_TOPICS.map((topic) => (
            <button
              key={topic}
              className={`topic-pill${activeTopic === topic ? ' active' : ''}`}
              onClick={() => setActiveTopic(topic)}
            >
              {topic}
            </button>
          ))}
        </div>
      </div>

      <main className="dashboard-root">
        {/* Ingest status bar */}
        <div className="ingest-bar">
          <div>
            <span className="pulse" />
            <span>
              {lastIngest ?? 'Articles refresh every 15 minutes automatically'}
            </span>
          </div>
          <button
            className="btn-ghost"
            onClick={triggerIngest}
            disabled={ingestLoading}
          >
            {ingestLoading ? 'Fetching...' : '↻ Refresh now'}
          </button>
        </div>

        {/* Section header */}
        <div className="section-head">
          <h2>
            {activeTopic === 'All'
              ? `Good ${getTimeOfDay()}, ${session?.user?.name?.split(' ')[0]}`
              : activeTopic}
          </h2>
          <span className="count">{articles.length} stories</span>
        </div>

        <div className="divider-double" style={{ marginBottom: '1px' }} />
        <div className="divider" style={{ marginBottom: '24px' }} />

        {/* Loading skeletons */}
        {loading && (
          <div className="news-grid">
            {[...Array(3)].map((_, i) => (
              <div key={i} className={`skeleton-card${i === 0 ? ' featured' : ''}`}>
                <div className="skeleton" style={{ height: 12, width: '40%' }} />
                <div className="skeleton" style={{ height: i === 0 ? 80 : 40, width: '90%' }} />
                <div className="skeleton" style={{ height: 12, width: '60%' }} />
                <div className="skeleton" style={{ height: 12, width: '75%' }} />
                <div className="skeleton" style={{ height: 10, width: '30%', marginTop: 8 }} />
              </div>
            ))}
          </div>
        )}

        {/* Top stories grid */}
        {!loading && articles.length === 0 && (
          <div className="news-grid">
            <div className="empty-state">
              <h3>No stories yet</h3>
              <p>
                Hit &ldquo;Refresh now&rdquo; above to fetch the latest articles,
                or visit <a href="/preferences" style={{ color: 'var(--accent)' }}>Preferences</a> to choose your topics.
              </p>
            </div>
          </div>
        )}

        {!loading && articles.length > 0 && (
          <>
            {/* Featured + 2 secondary */}
            <div className="news-grid">
              {featured && (
                <ArticleCard
                  article={featured}
                  featured
                  onRead={logRead}
                />
              )}
              {secondary.map((a) => (
                <ArticleCard key={a._id} article={a} onRead={logRead} />
              ))}
            </div>

            {/* Rest of articles */}
            {rest.length > 0 && (
              <>
                <div className="section-head" style={{ marginTop: 8 }}>
                  <h2>More stories</h2>
                </div>
                <div className="divider" style={{ marginBottom: '16px' }} />
                <div className="news-grid-sm">
                  {rest.map((a) => (
                    <ArticleCard key={a._id} article={a} onRead={logRead} />
                  ))}
                </div>
              </>
            )}
          </>
        )}
      </main>
    </>
  );
}

function getTimeOfDay(): string {
  const h = new Date().getHours();
  if (h < 12) return 'morning';
  if (h < 17) return 'afternoon';
  return 'evening';
}