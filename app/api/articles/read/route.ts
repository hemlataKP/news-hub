/**
 * app/api/articles/read/route.ts
 * POST /api/articles/read
 * Called when a user opens an article. Logs the read event and
 * updates the user's topic weights (the personalization engine).
 *
 * Body: { articleId: string, timeSpent?: number }
 */

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { connectDB } from '@/lib/mongodb';
import { Article } from '@/models/Article';
import { User } from '@/models/User';
import { ReadEvent } from '@/models/ReadEvent';

const WEIGHT_INCREMENT = 1;     // weight added per read
const DECAY_FACTOR = 0.98;      // gentle decay applied on each read event

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const userId = (session.user as any).id;

  const body = await req.json();
  const { articleId, timeSpent = 0 } = body as {
    articleId: string;
    timeSpent?: number;
  };

  if (!articleId) {
    return NextResponse.json({ error: 'articleId is required' }, { status: 400 });
  }

  await connectDB();

  // Load article to get its topics
  const article = await Article.findById(articleId).lean();
  if (!article) {
    return NextResponse.json({ error: 'Article not found' }, { status: 404 });
  }

  // Load user
  const user = await User.findById(userId);
  if (!user) {
    return NextResponse.json({ error: 'User not found' }, { status: 404 });
  }

  // 1. Log read event (upsert — idempotent if user reads same article twice)
  await ReadEvent.updateOne(
    { userId, articleId },
    {
      $set: { topics: article.topics, timeSpent },
      $setOnInsert: { userId, articleId, createdAt: new Date() },
    },
    { upsert: true }
  );

  // 2. Add article to user's read history (cap at 500 entries)
  const alreadyRead = user.readHistory
    .map((id) => id.toString())
    .includes(articleId);

  if (!alreadyRead) {
    user.readHistory.unshift(articleId as any);
    if (user.readHistory.length > 500) {
      user.readHistory = user.readHistory.slice(0, 500);
    }
  }

  // 3. Personalization — decay all weights then boost article's topics
  //    Decay: keeps old interests from dominating forever
  //    Boost: topics from THIS article get +1 (or +2 if time spent > 60s)
  (user as any).decayTopicWeights(DECAY_FACTOR);

  const boost = timeSpent > 60_000 ? WEIGHT_INCREMENT * 2 : WEIGHT_INCREMENT;
  for (const topic of article.topics) {
    (user as any).incrementTopicWeight(topic, boost);
  }

  await user.save();

  return NextResponse.json({ success: true, topics: article.topics });
}