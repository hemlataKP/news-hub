/**
 * app/api/articles/feed/route.ts
 * GET /api/articles/feed
 * Returns a personalised, ranked list of articles for the logged-in user.
 *
 * Ranking logic:
 *  score = topicWeight(article.topics) + recencyBoost(publishedAt)
 * Higher score → higher in feed.
 *
 * Query params:
 *  ?page=1&limit=20&topic=Technology
 */

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { connectDB } from '@/lib/mongodb';
import { Article } from '@/models/Article';
import { User } from '@/models/User';
import { expandTopics } from '@/lib/semantic';

const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 50;
const CACHE_SECONDS = 300; // 5 min stale-while-revalidate

/** Recency boost: newer articles get a score bonus (max 10, decays over 48h) */
function recencyBoost(publishedAt: Date): number {
  const ageMs = Date.now() - publishedAt.getTime();
  const ageHours = ageMs / (1000 * 60 * 60);
  return Math.max(0, 10 - (ageHours / 48) * 10); // 0–10 based on age
}

/** Sum of user's topic weights for an article's topics */
function topicScore(
  articleTopics: string[],
  weights: Map<string, number>
): number {
  return articleTopics.reduce((sum, t) => sum + (weights.get(t) ?? 0), 0);
}

export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const userId = (session.user as any).id;
  const { searchParams } = req.nextUrl;
  const page = Math.max(1, parseInt(searchParams.get('page') ?? '1'));
  const limit = Math.min(
    MAX_LIMIT,
    parseInt(searchParams.get('limit') ?? String(DEFAULT_LIMIT))
  );
  const topicFilter = searchParams.get('topic'); // optional single-topic filter

  await connectDB();

  // Load user weights
  const user = await User.findById(userId).lean();
  if (!user) {
    return NextResponse.json({ error: 'User not found' }, { status: 404 });
  }

  const weights = new Map(Object.entries(user.topicWeights ?? {})) as Map<
    string,
    number
  >;

  // Expand user topics to related ones for a broader but relevant feed
  const userTopics = Array.from(weights.keys());
  const expandedTopics = userTopics.length > 0 ? expandTopics(userTopics) : [];

  // Build MongoDB query
  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

  const query: Record<string, any> = {
    duplicateOf: null,                     // exclude duplicates
    publishedAt: { $gte: sevenDaysAgo },   // last 7 days only
  };

  if (topicFilter) {
    query.topics = topicFilter;
  } else if (expandedTopics.length > 0) {
    query.topics = { $in: expandedTopics }; // match any relevant topic
  }

  if (user.sources?.length > 0) {
    query.source = { $in: user.sources };
  }

  // Fetch a larger pool, then rank in memory (faster than DB-side scoring)
  const POOL_SIZE = Math.min(200, limit * 10);

  const articles = await Article.find(query)
    .sort({ publishedAt: -1 })
    .limit(POOL_SIZE)
    .lean();

  // Score and rank
  const scored = articles.map((a) => ({
    ...a,
    _score:
      topicScore(a.topics, weights) +
      recencyBoost(a.publishedAt),
  }));

  scored.sort((a, b) => b._score - a._score);

  // Paginate
  const total = scored.length;
  const start = (page - 1) * limit;
  const paginated = scored.slice(start, start + limit).map(({ _score, ...a }) => a);

  return NextResponse.json(
    {
      articles: paginated,
      pagination: {
        page,
        limit,
        total,
        hasMore: start + limit < total,
      },
      meta: {
        userTopics,
        expandedTopics,
        sources: user.sources,
      },
    },
    {
      headers: {
        'Cache-Control': `private, s-maxage=${CACHE_SECONDS}, stale-while-revalidate=${CACHE_SECONDS * 2}`,
      },
    }
  );
}