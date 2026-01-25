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
import HousingRAGLoader, { ChunkFileData } from '../src/loader';
import { createHash } from 'crypto';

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

function hashContent(content: string): string {
  return 'sha256:' + createHash('sha256').update(content).digest('hex').slice(0, 16);
}

/**
 * Get keywords that have cached chunks in the database.
 */
async function getCachedKeywords(
  pool: Pool,
  collectionId: string
): Promise<Set<string>> {
  const result = await pool.query(
    `SELECT DISTINCT kw
     FROM rag.chunk ch
     JOIN rag.document d ON d.id = ch.document_id,
     LATERAL jsonb_array_elements_text(ch.metadata->'keywords') AS kw
     WHERE d.collection_id = $1`,
    [collectionId]
  );
  return new Set(result.rows.map(r => r.kw));
}

/**
 * Insert chunks from remote ChunkFileData into PostgreSQL.
 */
async function insertRemoteChunks(
  pool: Pool,
  collectionId: string,
  chunkFileName: string,
  data: ChunkFileData
): Promise<{ documents: number; chunks: number }> {
  const documentMap = new Map<string, { chunks: Array<{ id: string; data: ChunkFileData['chunks'][string]; index: number }> }>();

  let chunkIndex = 0;
  for (const [chunkId, chunkData] of Object.entries(data.chunks)) {
    const docUri = chunkData.doc_uri || `sf://housing/chunk-file-${chunkFileName.replace('.json', '')}`;

    if (!documentMap.has(docUri)) {
      documentMap.set(docUri, { chunks: [] });
    }

    documentMap.get(docUri)!.chunks.push({
      id: chunkId,
      data: chunkData,
      index: chunkIndex++,
    });
  }

  let documentsInserted = 0;
  let chunksInserted = 0;

  for (const [docUri, docData] of documentMap) {
    const contentHash = hashContent(docUri + '-' + chunkFileName);
    const firstChunk = docData.chunks[0];
    const metadata = firstChunk?.data.metadata || {};

    const docResult = await pool.query(
      `INSERT INTO rag.document (collection_id, source_uri, source_type, content, content_hash, metadata, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (collection_id, content_hash) DO UPDATE SET updated_at = now()
       RETURNING id`,
      [
        collectionId,
        docUri,
        'json',
        `Housing data from ${docUri}`,
        contentHash,
        JSON.stringify(metadata),
        'chunked',
      ]
    );

    const documentId = docResult.rows[0].id;
    documentsInserted++;

    for (const chunk of docData.chunks) {
      await pool.query(
        `INSERT INTO rag.chunk (document_id, content, chunk_index, start_offset, end_offset, token_count, metadata)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         ON CONFLICT (document_id, chunk_index) DO UPDATE SET
           content = EXCLUDED.content,
           metadata = EXCLUDED.metadata`,
        [
          documentId,
          chunk.data.content,
          chunk.index,
          0,
          chunk.data.content.length,
          chunk.data.token_count || 250,
          JSON.stringify({
            chunk_id: chunk.id,
            keywords: chunk.data.keywords,
            source_metadata: chunk.data.metadata,
          }),
        ]
      );
      chunksInserted++;
    }
  }

  return { documents: documentsInserted, chunks: chunksInserted };
}

/**
 * Lazy load missing shards from GitHub for the given keywords.
 */
async function lazyLoadMissingShards(
  pool: Pool,
  collectionId: string,
  keywords: string[]
): Promise<{ loaded: number; skipped: number }> {
  const loader = new HousingRAGLoader();
  const cachedKeywords = await getCachedKeywords(pool, collectionId);
  
  // Find keywords that don't have any cached chunks
  const missingKeywords = keywords.filter(k => !cachedKeywords.has(k));
  
  if (missingKeywords.length === 0) {
    return { loaded: 0, skipped: keywords.length };
  }
  
  console.log(`\nLazy loading shards for: ${missingKeywords.join(', ')}`);
  
  // Collect all unique chunk files referenced by the shards
  const chunkFilesToLoad = new Set<string>();
  
  for (const keyword of missingKeywords) {
    const shard = await loader.loadShard(keyword);
    if (!shard) continue;
    
    for (const chunk of shard.chunks || []) {
      if (chunk.content_url) {
        const [filePath] = chunk.content_url.split('#');
        const fileName = filePath.replace('chunks/', '');
        chunkFilesToLoad.add(fileName);
      }
    }
  }
  
  let totalChunks = 0;
  
  for (const fileName of chunkFilesToLoad) {
    try {
      console.log(`  Fetching ${fileName} from GitHub...`);
      const chunkData = await loader.loadChunkFile(fileName);
      const { chunks } = await insertRemoteChunks(pool, collectionId, fileName, chunkData);
      totalChunks += chunks;
      console.log(`    Loaded ${chunks} chunks`);
    } catch (err) {
      console.error(`    Error loading ${fileName}:`, err);
    }
  }
  
  return { loaded: totalChunks, skipped: keywords.length - missingKeywords.length };
}

/**
 * Search chunks by querying the pre-extracted keywords in metadata.
 * 
 * The source data has keywords already extracted and stored in metadata->'keywords'.
 * Using jsonb operators (?|) is more efficient than ILIKE on content and ensures
 * consistency with the indexed keywords.
 */
async function searchByKeywords(
  pool: Pool,
  collectionId: string,
  keywords: string[],
  limit: number
): Promise<ChunkResult[]> {
  const result = await pool.query(
    `SELECT 
      ch.id as chunk_id,
      ch.content,
      ch.token_count,
      ch.metadata->'keywords' as keywords,
      d.source_uri as document_uri,
      (
        SELECT COUNT(*)::float / $2::float
        FROM jsonb_array_elements_text(ch.metadata->'keywords') kw
        WHERE kw = ANY($3::text[])
      ) as relevance_score
    FROM rag.chunk ch
    JOIN rag.document d ON d.id = ch.document_id
    WHERE d.collection_id = $1
      AND ch.metadata->'keywords' ?| $3::text[]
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
