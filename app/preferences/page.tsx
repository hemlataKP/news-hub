'use client';

import { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter, useSearchParams } from 'next/navigation';
import Header from '@/components/Header';

const AVAILABLE_TOPICS = [
  'Technology', 'AI', 'Business', 'Finance', 'Politics',
  'World', 'Health', 'Science', 'Green Energy', 'Sports', 'Entertainment',
];

const AVAILABLE_SOURCES = [
  { key: 'bbc',        name: 'BBC News',     desc: 'Global & UK' },
  { key: 'reuters',    name: 'Reuters',       desc: 'Wire service' },
  { key: 'guardian',   name: 'The Guardian',  desc: 'In-depth' },
  { key: 'techcrunch', name: 'TechCrunch',    desc: 'Tech & startups' },
  { key: 'hnews',      name: 'Hacker News',   desc: 'Dev community' },
];

export default function PreferencesPage() {
  const { status } = useSession();
  const router = useRouter();
  const searchParams = useSearchParams();
  const isWelcome = searchParams.get('welcome') === '1';

  const [selectedTopics, setSelectedTopics] = useState<string[]>([]);
  const [selectedSources, setSelectedSources] = useState<string[]>(['bbc', 'guardian']);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (status === 'unauthenticated') router.push('/login');
  }, [status, router]);

  // Load existing preferences
  useEffect(() => {
    if (status !== 'authenticated') return;
    fetch('/api/preferences')
      .then((r) => r.json())
      .then((data) => {
        setSelectedTopics(data.topics ?? []);
        setSelectedSources(data.sources ?? ['bbc', 'guardian']);
      })
      .finally(() => setLoading(false));
  }, [status]);

  function toggleTopic(topic: string) {
    setSelectedTopics((prev) =>
      prev.includes(topic) ? prev.filter((t) => t !== topic) : [...prev, topic]
    );
    setSaved(false);
  }

  function toggleSource(source: string) {
    setSelectedSources((prev) =>
      prev.includes(source) ? prev.filter((s) => s !== source) : [...prev, source]
    );
    setSaved(false);
  }

  async function handleSave() {
    if (selectedTopics.length === 0) {
      alert('Please select at least one topic.');
      return;
    }
    if (selectedSources.length === 0) {
      alert('Please select at least one news source.');
      return;
    }

    setSaving(true);
    try {
      const res = await fetch('/api/preferences', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topics: selectedTopics, sources: selectedSources }),
      });

      if (res.ok) {
        setSaved(true);
        if (isWelcome) {
          router.push('/dashboard');
        }
      }
    } finally {
      setSaving(false);
    }
  }

  if (status === 'loading' || loading) return null;

  return (
    <>
      <Header />
      <main className="prefs-root">

        {isWelcome && (
          <div className="msg-success" style={{ marginBottom: 32 }}>
            🎉 Account created! Choose your interests and we&apos;ll personalise your feed.
          </div>
        )}

        <div className="section-head" style={{ marginBottom: 24 }}>
          <h2 style={{ fontSize: '2rem' }}>Your Preferences</h2>
        </div>

        <div className="divider-double" style={{ marginBottom: 32 }} />

        {/* Topics */}
        <div className="prefs-section">
          <h3 className="prefs-title">Topics you care about</h3>
          <p className="prefs-sub">
            Select any topics — your feed will surface related articles and
            learn from what you read over time.
          </p>
          <div className="topic-grid">
            {AVAILABLE_TOPICS.map((topic) => (
              <button
                key={topic}
                className={`topic-toggle${selectedTopics.includes(topic) ? ' selected' : ''}`}
                onClick={() => toggleTopic(topic)}
              >
                <span>{selectedTopics.includes(topic) ? '✓' : '+'}</span>
                {topic}
              </button>
            ))}
          </div>
        </div>

        <div className="divider" style={{ margin: '32px 0' }} />

        {/* Sources */}
        <div className="prefs-section">
          <h3 className="prefs-title">News sources</h3>
          <p className="prefs-sub">
            Choose which outlets to pull from. You can change this anytime.
          </p>
          <div className="source-grid">
            {AVAILABLE_SOURCES.map((s) => (
              <button
                key={s.key}
                className={`source-toggle${selectedSources.includes(s.key) ? ' selected' : ''}`}
                onClick={() => toggleSource(s.key)}
              >
                <div className="source-name">{s.name}</div>
                <div className="source-desc">{s.desc}</div>
              </button>
            ))}
          </div>
        </div>

        <div className="divider" style={{ margin: '32px 0' }} />

        {/* Save */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <button
            className="btn-primary"
            style={{ width: 'auto', padding: '12px 36px' }}
            onClick={handleSave}
            disabled={saving}
          >
            {saving ? 'Saving...' : isWelcome ? 'Save & go to my feed →' : 'Save preferences'}
          </button>

          {saved && !isWelcome && (
            <span style={{
              fontFamily: 'var(--mono)',
              fontSize: '0.75rem',
              color: '#16a34a',
            }}>
              ✓ Saved
            </span>
          )}

          {!isWelcome && (
            <button
              className="btn-ghost"
              onClick={() => router.push('/dashboard')}
            >
              ← Back to feed
            </button>
          )}
        </div>

      </main>
    </>
  );
}