/**
 * Test RAG queries against loaded housing data
 *
 * Usage:
 *   npx ts-node scripts/test-rag-query.ts "What are my rights if I receive an eviction notice?"
 *   npx ts-node scripts/test-rag-query.ts --keywords eviction,mission,tenant
 *   npx ts-node scripts/test-rag-query.ts --limit 5 "rent control"
 *
 * Options:
 *   --limit N       Return top N results (default: 5)
 *   --keywords      Comma-separated keywords instead of natural language query
 *   --verbose       Show full chunk content
 */

import { Pool } from 'pg';

interface QueryOptions {
  limit: number;
  keywords: string[];
  query: string;
  verbose: boolean;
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
    } else if (!args[i].startsWith('--')) {
      options.query = args[i];
    }
  }

  return options;
}

function tokenize(query: string): string[] {
  const stopWords = new Set([
    'the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for',
    'of', 'with', 'by', 'from', 'as', 'is', 'was', 'are', 'were', 'be',
    'have', 'has', 'had', 'do', 'does', 'did', 'will', 'would', 'could',
    'should', 'may', 'might', 'must', 'can', 'this', 'that', 'these',
    'those', 'it', 'its', 'they', 'them', 'their', 'we', 'us', 'our',
    'you', 'your', 'my', 'what', 'how', 'when', 'where', 'why', 'who'
  ]);

  return query
    .toLowerCase()
    .split(/\W+/)
    .filter(word => word.length >= 3 && !stopWords.has(word));
}

async function searchByKeywords(
  pool: Pool,
  collectionId: string,
  keywords: string[],
  limit: number
): Promise<ChunkResult[]> {
  const keywordPattern = keywords.map(k => `%${k}%`).join('|');
  
  const result = await pool.query(
    `SELECT 
      ch.id as chunk_id,
      ch.content,
      ch.token_count,
      ch.metadata->'keywords' as keywords,
      d.source_uri as document_uri,
      (
        SELECT COUNT(*)::float / $2::float
        FROM unnest($3::text[]) AS kw
        WHERE ch.content ILIKE '%' || kw || '%'
           OR ch.metadata::text ILIKE '%' || kw || '%'
      ) as relevance_score
    FROM rag.chunk ch
    JOIN rag.document d ON d.id = ch.document_id
    WHERE d.collection_id = $1
      AND (
        ch.content ILIKE ANY(SELECT '%' || unnest($3::text[]) || '%')
        OR ch.metadata::text ILIKE ANY(SELECT '%' || unnest($3::text[]) || '%')
      )
    ORDER BY relevance_score DESC, ch.token_count DESC
    LIMIT $4`,
    [collectionId, keywords.length, keywords, limit]
  );

  return result.rows.map(row => ({
    chunk_id: row.chunk_id,
    content: row.content,
    token_count: row.token_count,
    keywords: row.keywords || [],
    document_uri: row.document_uri,
    relevance_score: parseFloat(row.relevance_score) || 0,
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
    console.log('\nOptions:');
    console.log('  --limit N       Return top N results (default: 5)');
    console.log('  --keywords      Comma-separated keywords');
    console.log('  --verbose       Show full chunk content');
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

    const chunkCount = await pool.query(
      `SELECT COUNT(*) as count FROM rag.chunk ch
       JOIN rag.document d ON d.id = ch.document_id
       WHERE d.collection_id = $1`,
      [collectionId]
    );

    console.log(`\nCollection: sf-housing (${collectionId})`);
    console.log(`Total chunks in database: ${chunkCount.rows[0].count}`);

    if (parseInt(chunkCount.rows[0].count, 10) === 0) {
      console.error('\nNo chunks found. Load data first with: pnpm run load:sample');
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
