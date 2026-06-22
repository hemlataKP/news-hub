/**
 * app/api/ingest/run/route.ts
 * Triggers the news collector.
 * Protected by INGEST_SECRET — safe to call from a cron service (e.g. Vercel Cron).
 *
 * POST /api/ingest/run
 * Header: Authorization: Bearer <INGEST_SECRET>
 *
 * Also used as a Vercel Cron endpoint:
 * Add to vercel.json:
 * {
 *   "crons": [{ "path": "/api/ingest/run", "schedule": "0,15,30,45 * * * *" }]
 * }
 */

import { NextRequest, NextResponse } from 'next/server';
import { runCollector } from '@/workers/collector';

export const maxDuration = 60; // Vercel function timeout (seconds)

function isAuthorized(req: NextRequest): boolean {
  const secret = process.env.INGEST_SECRET;
  if (!secret) return false; // must configure secret

  // Support both Authorization header and ?secret= query param
  const authHeader = req.headers.get('authorization');
  const bearerToken = authHeader?.startsWith('Bearer ')
    ? authHeader.slice(7)
    : null;

  const querySecret = req.nextUrl.searchParams.get('secret');

  return bearerToken === secret || querySecret === secret;
}

export async function POST(req: NextRequest) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    console.log('[Ingest] Starting collector run...');
    const summary = await runCollector();
    console.log(
      `[Ingest] Done — inserted ${summary.totalInserted}, duplicates ${summary.totalDuplicates}`
    );

    return NextResponse.json({ success: true, summary });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    console.error('[Ingest] Collector failed:', message);
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 }
    );
  }
}

/** Support GET for Vercel Cron (which sends GET requests) */
export async function GET(req: NextRequest) {
  return POST(req);
}