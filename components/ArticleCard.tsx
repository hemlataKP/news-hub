'use client';

interface Article {
  _id: string;
  title: string;
  url: string;
  source: string;
  summary: string;
  publishedAt: string;
  topics: string[];
}

interface ArticleCardProps {
  article: Article;
  featured?: boolean;
  onRead: (id: string) => void;
}

function timeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

export default function ArticleCard({ article, featured, onRead }: ArticleCardProps) {
  function handleClick() {
    // Log read event in background
    onRead(article._id);
    // Open article in new tab
    window.open(article.url, '_blank', 'noopener,noreferrer');
  }

  return (
    <div
      className={`article-card${featured ? ' featured' : ''}`}
      onClick={handleClick}
      role="article"
      tabIndex={0}
      onKeyDown={(e) => e.key === 'Enter' && handleClick()}
    >
      <span className="card-source">{article.source}</span>

      <h2 className="card-title">{article.title}</h2>

      {article.summary && (
        <p className="card-summary">{article.summary}</p>
      )}

      <div className="card-meta">
        <span className="card-time">{timeAgo(article.publishedAt)}</span>
        <div className="card-topics">
          {article.topics.slice(0, 2).map((t) => (
            <span key={t} className="topic-tag">{t}</span>
          ))}
        </div>
      </div>
    </div>
  );
}