/**
 * workers/collector.ts
 * Fetches RSS feeds from configured news sources,
 * deduplicates articles, tags topics, and upserts into MongoDB.
 */

import Parser from 'rss-parser';
import { connectDB } from '@/lib/mongodb';
import { Article } from '@/models/Article';
import { generateFingerprint, isDuplicate } from '@/lib/dedup';
import { extractTopics } from '@/lib/semantic';

const parser = new Parser({
  timeout: 10_000,
  headers: { 'User-Agent': 'NewsHub/1.0 (RSS Reader)' },
});

/** RSS feed URLs for each source key */
const SOURCE_FEEDS: Record<string, string[]> = {
  bbc: [
    'https://feeds.bbci.co.uk/news/rss.xml',
    'https://feeds.bbci.co.uk/news/technology/rss.xml',
    'https://feeds.bbci.co.uk/news/science_and_environment/rss.xml',
    'https://feeds.bbci.co.uk/news/business/rss.xml',
  ],
  reuters: [
    'https://feeds.reuters.com/reuters/topNews',
    'https://feeds.reuters.com/reuters/technologyNews',
    'https://feeds.reuters.com/reuters/businessNews',
  ],
  guardian: [
    'https://www.theguardian.com/world/rss',
    'https://www.theguardian.com/technology/rss',
    'https://www.theguardian.com/science/rss',
    'https://www.theguardian.com/environment/rss',
  ],
  techcrunch: [
    'https://techcrunch.com/feed/',
  ],
  hnews: [
    'https://hnrss.org/frontpage',
  ],
};

interface CollectorResult {
  source: string;
  fetched: number;
  inserted: number;
  duplicates: number;
  errors: string[];
}

interface CollectorSummary {
  startedAt: string;
  finishedAt: string;
  durationMs: number;
  totalFetched: number;
  totalInserted: number;
  totalDuplicates: number;
  results: CollectorResult[];
}

/** Fetch and parse a single RSS feed URL */
async function fetchFeed(url: string) {
  try {
    const feed = await parser.parseURL(url);
    return feed.items ?? [];
  } catch (err) {
    throw new Error(
      `Failed to fetch ${url}: ${err instanceof Error ? err.message : 'unknown error'}`
    );
  }
}

/** Process articles from one source */
async function processSource(sourceKey: string): Promise<CollectorResult> {
  const result: CollectorResult = {
    source: sourceKey,
    fetched: 0,
    inserted: 0,
    duplicates: 0,
    errors: [],
  };

  const feeds = SOURCE_FEEDS[sourceKey];
  if (!feeds) {
    result.errors.push(`No feeds configured for source: ${sourceKey}`);
    return result;
  }

  for (const feedUrl of feeds) {
    let items: Parser.Item[] = [];

    try {
      items = await fetchFeed(feedUrl);
    } catch (err) {
      result.errors.push(err instanceof Error ? err.message : String(err));
      continue;
    }

    for (const item of items) {
      const title = item.title?.trim();
      const url = item.link?.trim() ?? item.guid?.trim();

      if (!title || !url) continue;

      result.fetched++;

      const summary = item.contentSnippet?.trim() ?? item.summary?.trim() ?? '';
      const publishedAt = item.pubDate ? new Date(item.pubDate) : new Date();
      const imageUrl =
        (item as any).enclosure?.url ??
        (item as any)['media:content']?.$.url ??
        undefined;

      // 1. Generate fingerprint for dedup
      const fingerprint = generateFingerprint(title, summary);

      // 2. Check for near-duplicates already in DB
      const cutoff = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000); // last 7 days
      const recentArticles = await Article.find(
        { publishedAt: { $gte: cutoff } },
        { fingerprint: 1 }
      ).lean();

      const duplicateDoc = recentArticles.find((a) =>
        isDuplicate(a.fingerprint, fingerprint)
      );

      if (duplicateDoc) {
        result.duplicates++;
        // Still upsert by URL so we don't re-process, but mark as duplicate
        await Article.updateOne(
          { url },
          {
            $setOnInsert: {
              title,
              url,
              source: sourceKey,
              summary,
              imageUrl,
              publishedAt,
              fingerprint,
              topics: [],
              duplicateOf: duplicateDoc._id,
            },
          },
          { upsert: true }
        );
        continue;
      }

      // 3. Extract semantic topics
      const topics = extractTopics(title, summary);

      // 4. Upsert into MongoDB (url is unique — safe to re-run)
      const upsertResult = await Article.updateOne(
        { url },
        {
          $setOnInsert: {
            title,
            url,
            source: sourceKey,
            summary,
            imageUrl,
            publishedAt,
            fingerprint,
            topics,
            duplicateOf: null,
          },
        },
        { upsert: true }
      );

      if (upsertResult.upsertedCount > 0) {
        result.inserted++;
      }
    }
  }

  return result;
}

/** Main collector entry point — called by the cron job or API trigger */
export async function runCollector(): Promise<CollectorSummary> {
  const startedAt = new Date();
  await connectDB();

  const enabledSources = (process.env.NEWS_SOURCES ?? 'bbc,guardian,techcrunch')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);

  // Process all sources in parallel (with individual error isolation)
  const results = await Promise.all(
    enabledSources.map((source) => processSource(source))
  );

  const finishedAt = new Date();

  return {
    startedAt: startedAt.toISOString(),
    finishedAt: finishedAt.toISOString(),
    durationMs: finishedAt.getTime() - startedAt.getTime(),
    totalFetched: results.reduce((s, r) => s + r.fetched, 0),
    totalInserted: results.reduce((s, r) => s + r.inserted, 0),
    totalDuplicates: results.reduce((s, r) => s + r.duplicates, 0),
    results,
  };
}