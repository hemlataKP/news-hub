/**
 * app/api/preferences/route.ts
 * GET  /api/preferences       → returns current user's topic weights + sources
 * PUT  /api/preferences       → updates topics and/or sources
 */

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { connectDB } from '@/lib/mongodb';
import { User } from '@/models/User';
import { TOPIC_MAP } from '@/lib/semantic';

const VALID_TOPICS = Object.keys(TOPIC_MAP);
const VALID_SOURCES = ['bbc', 'reuters', 'guardian', 'techcrunch', 'hnews'];

async function getUser(userId: string) {
  await connectDB();
  return User.findById(userId);
}

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const userId = (session.user as any).id;
  const user = await getUser(userId);

  if (!user) {
    return NextResponse.json({ error: 'User not found' }, { status: 404 });
  }

  // Convert Map to plain object for JSON serialisation
  const topicWeights = Object.fromEntries(user.topicWeights ?? new Map());

  return NextResponse.json({
    topics: Object.keys(topicWeights),          // topics the user has interacted with
    topicWeights,                                // raw weights for UI display
    sources: user.sources,
    availableTopics: VALID_TOPICS,
    availableSources: VALID_SOURCES,
  });
}

export async function PUT(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const userId = (session.user as any).id;
  const body = await req.json();
  const { topics, sources } = body as {
    topics?: string[];
    sources?: string[];
  };

  await connectDB();
  const user = await User.findById(userId);
  if (!user) {
    return NextResponse.json({ error: 'User not found' }, { status: 404 });
  }

  // Update preferred topics — set a base weight of 5 for newly added topics
  if (Array.isArray(topics)) {
    const invalid = topics.filter((t) => !VALID_TOPICS.includes(t));
    if (invalid.length > 0) {
      return NextResponse.json(
        { error: `Invalid topics: ${invalid.join(', ')}` },
        { status: 400 }
      );
    }

    // Seed weights for new topics; don't override weights for existing ones
    for (const topic of topics) {
      if (!user.topicWeights.has(topic)) {
        user.topicWeights.set(topic, 5); // base preference weight
      }
    }

    // Remove topics that the user explicitly removed
    const currentTopics = Array.from(user.topicWeights.keys());
    for (const t of currentTopics) {
      if (!topics.includes(t)) {
        user.topicWeights.delete(t);
      }
    }
  }

  // Update preferred sources
  if (Array.isArray(sources)) {
    const invalid = sources.filter((s) => !VALID_SOURCES.includes(s));
    if (invalid.length > 0) {
      return NextResponse.json(
        { error: `Invalid sources: ${invalid.join(', ')}` },
        { status: 400 }
      );
    }
    user.sources = sources;
  }

  await user.save();

  return NextResponse.json({
    success: true,
    topics: Array.from(user.topicWeights.keys()),
    sources: user.sources,
  });
}