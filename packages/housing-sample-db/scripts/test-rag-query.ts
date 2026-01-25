/**
 * Test RAG queries against loaded housing data
 *
 * Usage:
 *   npx ts-node scripts/test-rag-query.ts "What are my rights if I receive an eviction notice?"
 *   npx ts-node scripts/test-rag-query.ts --keywords eviction,mission,tenant
 *   npx ts-node scripts/test-rag-query.ts --limit 5 "rent control"
 *   npx ts-node scripts/test-rag-query.ts --lazy "ADU permits"
 *
 * Options:
 *   --limit N       Return top N results (default: 5)
 *   --keywords      Comma-separated keywords instead of natural language query
 *   --verbose       Show full chunk content
 *   --lazy          Auto-load missing shards from GitHub before querying
 */

import { Pool } from 'pg';
import {
  RAGLoader,
  lazyLoadMissingShards as ragLazyLoadMissingShards,
  searchByKeywords as ragSearchByKeywords,
} from '@sf-ai/rag-loader';

const HOUSING_BASE_URL =
  'https://raw.githubusercontent.com/city-of-san-francisco/housing-hub/main/packages/housing-sample-db';

interface QueryOptions {
  limit: number;
  keywords: string[];
  query: string;
  verbose: boolean;
  lazy: boolean;
}

interface ChunkResult {
  chunk_id: string;
  content: string;
  token_count: number;
  keywords: string[];
  document_uri: string;
  relevance_score: number;
}

function parseArgs(): QueryOptions {
  const args = process.argv.slice(2);
  const options: QueryOptions = {
    limit: 5,
    keywords: [],
    query: '',
    verbose: false,
    lazy: false,
  };

  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--limit' && args[i + 1]) {
      options.limit = parseInt(args[i + 1], 10);
      i++;
    } else if (args[i] === '--keywords' && args[i + 1]) {
      options.keywords = args[i + 1].split(',').map(k => k.trim().toLowerCase());
      i++;
    } else if (args[i] === '--verbose') {
      options.verbose = true;
    } else if (args[i] === '--lazy') {
      options.lazy = true;
    } else if (!args[i].startsWith('--')) {
      options.query = args[i];
    }
  }

  return options;
}

/**
 * Tokenize query into keywords.
 * 
 * Note: No stopword filtering is needed because the source data
 * already has pre-extracted keywords with stopwords removed during indexing.
 * Adding stopword filtering here would risk mismatches with the indexed keywords.
 */
function tokenize(query: string): string[] {
  return query
    .toLowerCase()
    .split(/\W+/)
    .filter(word => word.length >= 3);
}

/**
 * Lazy load missing shards from GitHub for the given keywords.
 * Uses @sf-ai/rag-loader for the heavy lifting.
 */
async function lazyLoadMissingShards(
  pool: Pool,
  collectionId: string,
  keywords: string[]
): Promise<{ loaded: number; skipped: number }> {
  const loader = new RAGLoader({ baseUrl: HOUSING_BASE_URL });
  return ragLazyLoadMissingShards(loader, pool, collectionId, keywords, 'sf://housing');
}

/**
 * Search chunks by querying the pre-extracted keywords in metadata.
 * Uses @sf-ai/rag-loader for the heavy lifting.
 */
async function searchByKeywords(
  pool: Pool,
  collectionId: string,
  keywords: string[],
  limit: number
): Promise<ChunkResult[]> {
  const results = await ragSearchByKeywords(pool, collectionId, keywords, limit);
  return results.map((row) => ({
    chunk_id: row.chunk_id,
    content: row.content,
    token_count: 0, // Not returned by ragSearchByKeywords
    keywords: (row.metadata?.keywords as string[]) || [],
    document_uri: row.document_id,
    relevance_score: row.match_count / keywords.length,
  }));
}

function formatResult(result: ChunkResult, index: number, verbose: boolean): string {
  const lines: string[] = [];
  lines.push(`\n--- Result ${index + 1} (score: ${result.relevance_score.toFixed(2)}) ---`);
  lines.push(`Document: ${result.document_uri}`);
  lines.push(`Tokens: ${result.token_count}`);
  
  if (result.keywords && result.keywords.length > 0) {
    const kwList = Array.isArray(result.keywords) ? result.keywords : [];
    lines.push(`Keywords: ${kwList.slice(0, 10).join(', ')}${kwList.length > 10 ? '...' : ''}`);
  }

  if (verbose) {
    lines.push(`\nContent:\n${result.content}`);
  } else {
    const preview = result.content.slice(0, 300).replace(/\n/g, ' ');
    lines.push(`Preview: ${preview}${result.content.length > 300 ? '...' : ''}`);
  }

  return lines.join('\n');
}

function generateRAGContext(results: ChunkResult[]): string {
  const contextParts = results.map((r, i) => 
    `[Source ${i + 1}]: ${r.content.slice(0, 500)}${r.content.length > 500 ? '...' : ''}`
  );
  
  return contextParts.join('\n\n');
}

async function main() {
  const options = parseArgs();

  if (!options.query && options.keywords.length === 0) {
    console.log('Usage: npx ts-node scripts/test-rag-query.ts "your query here"');
    console.log('       npx ts-node scripts/test-rag-query.ts --keywords eviction,tenant');
    console.log('       npx ts-node scripts/test-rag-query.ts --lazy "ADU permits"');
    console.log('\nOptions:');
    console.log('  --limit N       Return top N results (default: 5)');
    console.log('  --keywords      Comma-separated keywords');
    console.log('  --verbose       Show full chunk content');
    console.log('  --lazy          Auto-load missing shards from GitHub before querying');
    process.exit(1);
  }

  const keywords = options.keywords.length > 0 
    ? options.keywords 
    : tokenize(options.query);

  console.log('Housing Sample DB - RAG Query Test');
  console.log('===================================');
  console.log(`Query: ${options.query || '(keywords mode)'}`);
  console.log(`Keywords: ${keywords.join(', ')}`);
  console.log(`Limit: ${options.limit}`);
  console.log(`Lazy loading: ${options.lazy ? 'enabled' : 'disabled'}`);

  const pool = new Pool();

  try {
    const collectionResult = await pool.query(
      `SELECT id FROM rag.collection WHERE name = 'sf-housing'`
    );

    if (collectionResult.rows.length === 0) {
      console.error('\nError: Collection "sf-housing" not found.');
      console.error('Run pgpm deploy first, then load chunks with: pnpm run load:sample');
      process.exit(1);
    }

    const collectionId = collectionResult.rows[0].id;

    // Lazy load missing shards if enabled
    if (options.lazy) {
      const { loaded, skipped } = await lazyLoadMissingShards(pool, collectionId, keywords);
      if (loaded > 0) {
        console.log(`Lazy loaded ${loaded} chunks (${skipped} keywords already cached)`);
      }
    }

    const chunkCount = await pool.query(
      `SELECT COUNT(*) as count FROM rag.chunk ch
       JOIN rag.document d ON d.id = ch.document_id
       WHERE d.collection_id = $1`,
      [collectionId]
    );

    console.log(`\nCollection: sf-housing (${collectionId})`);
    console.log(`Total chunks in database: ${chunkCount.rows[0].count}`);

    if (parseInt(chunkCount.rows[0].count, 10) === 0 && !options.lazy) {
      console.error('\nNo chunks found. Load data first with: pnpm run load:sample');
      console.error('Or use --lazy to auto-load from GitHub.');
      process.exit(1);
    }

    console.log('\nSearching...');
    const results = await searchByKeywords(pool, collectionId, keywords, options.limit);

    if (results.length === 0) {
      console.log('\nNo results found for the given keywords.');
      console.log('Try different keywords or load more data.');
      process.exit(0);
    }

    console.log(`\nFound ${results.length} relevant chunks:`);

    for (let i = 0; i < results.length; i++) {
      console.log(formatResult(results[i], i, options.verbose));
    }

    console.log('\n===================================');
    console.log('RAG Context (for LLM prompt):');
    console.log('===================================');
    console.log(generateRAGContext(results));

    console.log('\n===================================');
    console.log('Example LLM Prompt:');
    console.log('===================================');
    console.log(`
You are a helpful assistant for San Francisco housing questions.
Use the following context to answer the user's question.
If the answer is not in the context, say you don't have enough information.

Context:
${generateRAGContext(results)}

User Question: ${options.query || keywords.join(' ')}

Answer:`);

  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error('Error:', err);
  process.exit(1);
});
