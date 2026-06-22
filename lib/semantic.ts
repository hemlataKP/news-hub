/**
 * lib/semantic.ts
 * Maps article text to topic clusters using keyword synonym maps.
 * No external API needed — pure dictionary-based semantic tagging.
 */

/** Topic → array of keywords/phrases that map to it */
const TOPIC_MAP: Record<string, string[]> = {
  'Technology': [
    'tech', 'software', 'hardware', 'startup', 'silicon valley',
    'artificial intelligence', 'machine learning', 'algorithm', 'app',
    'smartphone', 'computing', 'digital', 'cyber', 'internet', 'cloud',
    'semiconductor', 'chip', 'processor', 'robotics', 'automation',
  ],
  'AI': [
    'ai', 'artificial intelligence', 'machine learning', 'deep learning',
    'neural network', 'chatgpt', 'openai', 'large language model', 'llm',
    'generative ai', 'gpt', 'claude', 'gemini', 'copilot', 'autonomous',
  ],
  'Green Energy': [
    'green energy', 'renewable', 'solar', 'wind turbine', 'solar panel',
    'wind farm', 'clean energy', 'carbon', 'emissions', 'climate',
    'electric vehicle', 'ev', 'battery', 'hydrogen', 'net zero',
    'sustainability', 'fossil fuel', 'offshore wind', 'photovoltaic',
  ],
  'Politics': [
    'government', 'election', 'parliament', 'senate', 'congress',
    'president', 'prime minister', 'policy', 'legislation', 'bill',
    'democrat', 'republican', 'vote', 'campaign', 'political', 'diplomat',
    'foreign policy', 'sanction', 'treaty',
  ],
  'Business': [
    'economy', 'market', 'stock', 'shares', 'revenue', 'profit', 'earnings',
    'gdp', 'inflation', 'interest rate', 'federal reserve', 'central bank',
    'merger', 'acquisition', 'ipo', 'startup', 'investment', 'fund',
    'trade', 'tariff', 'supply chain', 'recession',
  ],
  'Health': [
    'health', 'medical', 'hospital', 'vaccine', 'drug', 'clinical trial',
    'fda', 'who', 'pandemic', 'virus', 'cancer', 'disease', 'treatment',
    'mental health', 'surgery', 'patient', 'doctor', 'medicine', 'pharma',
    'nutrition', 'obesity', 'diabetes',
  ],
  'Science': [
    'science', 'research', 'study', 'discovery', 'experiment', 'nasa',
    'space', 'astronomy', 'physics', 'biology', 'chemistry', 'genome',
    'dna', 'climate change', 'ocean', 'species', 'planet', 'satellite',
    'telescope', 'quantum',
  ],
  'Sports': [
    'football', 'soccer', 'basketball', 'cricket', 'tennis', 'golf',
    'olympic', 'championship', 'tournament', 'match', 'league', 'player',
    'coach', 'team', 'stadium', 'transfer', 'world cup', 'nba', 'nfl',
    'ipl', 'formula 1', 'f1',
  ],
  'Entertainment': [
    'movie', 'film', 'music', 'album', 'artist', 'celebrity', 'oscar',
    'grammy', 'netflix', 'streaming', 'tv show', 'series', 'actor',
    'director', 'box office', 'concert', 'tour', 'award', 'billboard',
  ],
  'World': [
    'war', 'conflict', 'military', 'ukraine', 'russia', 'china', 'india',
    'middle east', 'israel', 'gaza', 'nato', 'united nations', 'refugee',
    'humanitarian', 'protest', 'coup', 'ceasefire', 'troops', 'border',
  ],
  'Finance': [
    'bitcoin', 'crypto', 'cryptocurrency', 'blockchain', 'ethereum',
    'defi', 'nft', 'fintech', 'bank', 'loan', 'mortgage', 'real estate',
    'property', 'hedge fund', 'venture capital', 'private equity',
  ],
};

/** Precompute lowercase keyword list for fast matching */
const COMPILED: Array<{ topic: string; keywords: string[] }> = Object.entries(
  TOPIC_MAP
).map(([topic, keywords]) => ({
  topic,
  keywords: keywords.map((k) => k.toLowerCase()),
}));

/**
 * Extract topic tags from article title + summary.
 * Returns an array of matched topic strings (deduplicated, max 5).
 */
export function extractTopics(title: string, summary = ''): string[] {
  const text = `${title} ${summary}`.toLowerCase().replace(/[^a-z0-9\s]/g, ' ');

  const matched = new Set<string>();

  for (const { topic, keywords } of COMPILED) {
    for (const keyword of keywords) {
      if (text.includes(keyword)) {
        matched.add(topic);
        break; // one match per topic is enough
      }
    }
    if (matched.size >= 5) break; // cap at 5 topics per article
  }

  return Array.from(matched);
}

/**
 * Expand a user's chosen topic into related topics.
 * Used by the feed ranking to surface semantically related articles.
 * e.g. "Green Energy" → ["Green Energy", "Science", "Business"]
 */
export function expandTopics(topics: string[]): string[] {
  const RELATED: Record<string, string[]> = {
    'Green Energy': ['Science', 'Business', 'Technology'],
    'AI': ['Technology', 'Business', 'Science'],
    'Technology': ['AI', 'Business', 'Finance'],
    'Politics': ['World', 'Business'],
    'Business': ['Finance', 'Technology', 'Politics'],
    'Finance': ['Business', 'Technology'],
    'Health': ['Science'],
    'Sports': [],
    'Entertainment': [],
    'Science': ['Health', 'Technology', 'Green Energy'],
    'World': ['Politics'],
  };

  const expanded = new Set<string>(topics);
  for (const topic of topics) {
    const related = RELATED[topic] ?? [];
    related.forEach((r) => expanded.add(r));
  }
  return Array.from(expanded);
}

export { TOPIC_MAP };