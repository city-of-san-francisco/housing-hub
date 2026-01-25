import type { SearchResult } from './types';

const BASE_URL =
  'https://raw.githubusercontent.com/city-of-san-francisco/housing-hub/main/packages/housing-sample-db';

const STOP_WORDS = new Set([
  'the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for',
  'of', 'with', 'by', 'from', 'as', 'is', 'was', 'are', 'were', 'be',
  'have', 'has', 'had', 'do', 'does', 'did', 'will', 'would', 'could',
  'should', 'may', 'might', 'must', 'can', 'this', 'that', 'these',
  'those', 'it', 'its', 'they', 'them', 'their', 'we', 'us', 'our',
  'you', 'your', 'my', 'what', 'how', 'when', 'where', 'why', 'who',
]);

const cache = new Map<string, { data: unknown; ts: number }>();
const CACHE_TTL = 15 * 60 * 1000;

async function fetchJson<T>(url: string): Promise<T> {
  const cached = cache.get(url);
  if (cached && Date.now() - cached.ts < CACHE_TTL) {
    return cached.data as T;
  }

  const res = await fetch(url);
  if (!res.ok) throw new Error(`Fetch failed: ${url}`);

  const data = await res.json();
  cache.set(url, { data, ts: Date.now() });
  return data as T;
}

function tokenize(query: string): string[] {
  return query
    .toLowerCase()
    .split(/\W+/)
    .filter((w) => w.length >= 3 && !STOP_WORDS.has(w));
}

interface ShardChunk {
  id: string;
  score: number;
  content_url?: string;
  title?: string;
  preview?: string;
}

async function loadShard(keyword: string): Promise<ShardChunk[]> {
  const safe = keyword.toLowerCase().replace(/[^a-z0-9]/g, '');
  if (safe.length < 3) return [];

  try {
    const data = await fetchJson<{ chunks?: ShardChunk[] }>(
      `${BASE_URL}/shards/${safe}.json`
    );
    return data.chunks || [];
  } catch {
    return [];
  }
}

async function loadChunkContent(
  chunkId: string,
  contentUrl: string
): Promise<{ content?: string; metadata?: Record<string, unknown>; keywords?: string[] } | null> {
  try {
    const fileName = contentUrl.split('#')[0].replace('chunks/', '');
    const data = await fetchJson<{
      chunks?: Record<string, { content?: string; metadata?: Record<string, unknown>; keywords?: string[] }>;
    }>(`${BASE_URL}/chunks/${fileName}`);
    return data.chunks?.[chunkId] || null;
  } catch {
    return null;
  }
}

export async function search(
  query: string,
  options: { limit?: number; loadContent?: boolean } = {}
): Promise<SearchResult[]> {
  const { limit = 10, loadContent = false } = options;
  const keywords = tokenize(query);

  if (keywords.length === 0) return [];

  // Load shards in parallel
  const shardResults = await Promise.all(keywords.map(loadShard));
  const allChunks = shardResults.flat();

  if (allChunks.length === 0) return [];

  // Aggregate scores
  const scores = new Map<string, number>();
  const chunks = new Map<string, ShardChunk>();

  for (const chunk of allChunks) {
    scores.set(chunk.id, (scores.get(chunk.id) || 0) + chunk.score);
    if (!chunks.has(chunk.id) || chunk.score > (chunks.get(chunk.id)?.score || 0)) {
      chunks.set(chunk.id, chunk);
    }
  }

  // Rank and limit
  const ranked: SearchResult[] = Array.from(scores.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([id, score]) => ({ id, score, ...chunks.get(id) }));

  // Optionally load full content
  if (loadContent) {
    await Promise.all(
      ranked.map(async (r) => {
        if (!r.content_url) return;
        const full = await loadChunkContent(r.id, r.content_url);
        if (full) Object.assign(r, full);
      })
    );
  }

  return ranked;
}
