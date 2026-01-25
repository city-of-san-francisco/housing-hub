import { NextRequest, NextResponse } from 'next/server';
import { search } from '@/lib/housing';
import { isDatabaseConfigured, searchDatabase } from '@/lib/db';
import type { SearchResponse, SearchResult, Category } from '@/lib/types';

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const query = searchParams.get('q');
  const limit = parseInt(searchParams.get('limit') || '10');
  const source = searchParams.get('source') || 'auto';
  const loadContent = searchParams.get('content') === 'true';
  const category = searchParams.get('category') as Category | null;

  if (!query) {
    return NextResponse.json({ error: 'Missing "q" parameter' }, { status: 400 });
  }

  const start = Date.now();

  try {
    const useDb = source === 'database' || (source === 'auto' && isDatabaseConfigured());

    if (source === 'database' && !isDatabaseConfigured()) {
      return NextResponse.json({ error: 'Database not configured' }, { status: 503 });
    }

    let results: SearchResult[];
    let usedSource: 'local' | 'database' = 'local';

    if (useDb) {
      try {
        results = (await searchDatabase(query, {
          limit,
          category: category || undefined,
        })) as SearchResult[];
        usedSource = 'database';
      } catch {
        results = await search(query, { limit, loadContent });
      }
    } else {
      results = await search(query, { limit, loadContent });
    }

    // Add category to results if provided
    if (category) {
      results = results.map((r) => ({ ...r, category }));
    }

    return NextResponse.json({
      results,
      query,
      category,
      source: usedSource,
      timing: Date.now() - start,
    } satisfies SearchResponse);
  } catch (error) {
    console.error('Search error:', error);
    return NextResponse.json({ error: 'Search failed' }, { status: 500 });
  }
}
