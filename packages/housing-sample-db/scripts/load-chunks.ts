/**
 * Load housing chunks from JSON files into PostgreSQL
 *
 * Usage:
 *   npx ts-node scripts/load-chunks.ts --limit 5
 *   npx ts-node scripts/load-chunks.ts --all
 *   npx ts-node scripts/load-chunks.ts --remote --keywords eviction,adu,permits
 *
 * Options:
 *   --limit N       Load only the first N chunk files (default: 1)
 *   --all           Load all chunk files
 *   --dry-run       Show what would be loaded without inserting
 *   --remote        Fetch chunks from GitHub instead of local files
 *   --keywords      Comma-separated keywords to load shards for (requires --remote)
 */

import { readFileSync, readdirSync, existsSync } from 'fs';
import { join } from 'path';
import { Pool } from 'pg';
import { createHash } from 'crypto';
import {
  RAGLoader,
  loadFromRemote as ragLoadFromRemote,
  ChunkFileData,
} from '@sf-ai/rag-loader';

const HOUSING_BASE_URL =
  'https://raw.githubusercontent.com/city-of-san-francisco/housing-hub/main/packages/housing-sample-db';

interface ChunkData {
  content: string;
  doc_uri: string;
  keywords: string[];
  metadata: Record<string, unknown>;
  token_count: number;
}

interface ChunkFile {
  shard_index: number;
  chunks: Record<string, ChunkData>;
}

interface LoadOptions {
  limit: number;
  all: boolean;
  dryRun: boolean;
  remote: boolean;
  keywords: string[];
}

function parseArgs(): LoadOptions {
  const args = process.argv.slice(2);
  const options: LoadOptions = {
    limit: 1,
    all: false,
    dryRun: false,
    remote: false,
    keywords: [],
  };

  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--limit' && args[i + 1]) {
      options.limit = parseInt(args[i + 1], 10);
      i++;
    } else if (args[i] === '--all') {
      options.all = true;
    } else if (args[i] === '--dry-run') {
      options.dryRun = true;
    } else if (args[i] === '--remote') {
      options.remote = true;
    } else if (args[i] === '--keywords' && args[i + 1]) {
      options.keywords = args[i + 1].split(',').map(k => k.trim().toLowerCase());
      i++;
    }
  }

  return options;
}

function getChunkFiles(chunksDir: string, options: LoadOptions): string[] {
  const files = readdirSync(chunksDir)
    .filter((f) => f.endsWith('.json'))
    .sort();

  if (options.all) {
    return files;
  }

  return files.slice(0, options.limit);
}

function hashContent(content: string): string {
  return 'sha256:' + createHash('sha256').update(content).digest('hex').slice(0, 16);
}

/**
 * Load chunks from GitHub by fetching shards for the given keywords,
 * then loading the referenced chunk files.
 * Uses @sf-ai/rag-loader for the heavy lifting.
 */
async function loadFromRemote(
  pool: Pool,
  collectionId: string,
  keywords: string[],
  dryRun: boolean
): Promise<{ loaded: number; skipped: number; filesLoaded: string[] }> {
  if (dryRun) {
    console.log('Dry run mode - would load shards for:', keywords.join(', '));
    return { loaded: 0, skipped: 0, filesLoaded: [] };
  }

  const loader = new RAGLoader({ baseUrl: HOUSING_BASE_URL });
  return ragLoadFromRemote(loader, pool, collectionId, keywords, 'sf://housing');
}

async function loadChunkFile(
  pool: Pool,
  collectionId: string,
  filePath: string,
  dryRun: boolean
): Promise<{ documents: number; chunks: number }> {
  const fileContent = readFileSync(filePath, 'utf-8');
  const data: ChunkFile = JSON.parse(fileContent);

  const documentMap = new Map<string, { chunks: Array<{ id: string; data: ChunkData; index: number }> }>();

  let chunkIndex = 0;
  for (const [chunkId, chunkData] of Object.entries(data.chunks)) {
    const docUri = chunkData.doc_uri || `sf://housing/chunk-file-${data.shard_index}`;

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
    const contentHash = hashContent(docUri + '-' + data.shard_index);
    const firstChunk = docData.chunks[0];
    const metadata = firstChunk?.data.metadata || {};

    if (dryRun) {
      console.log(`  Would insert document: ${docUri} with ${docData.chunks.length} chunks`);
      documentsInserted++;
      chunksInserted += docData.chunks.length;
      continue;
    }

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

async function main() {
  const options = parseArgs();
  const packageDir = join(__dirname, '..');
  const chunksDir = join(packageDir, 'chunks');

  console.log('Housing Sample DB - Chunk Loader');
  console.log('================================');
  
  if (options.remote) {
    console.log(`Mode: Remote (GitHub)`);
    console.log(`Keywords: ${options.keywords.length > 0 ? options.keywords.join(', ') : '(none)'}`);
    console.log(`Dry run: ${options.dryRun}`);
    
    if (options.keywords.length === 0) {
      console.error('\nError: --remote requires --keywords to specify which shards to load.');
      console.error('Usage: npx ts-node scripts/load-chunks.ts --remote --keywords eviction,adu,permits');
      process.exit(1);
    }
  } else {
    console.log(`Mode: Local files`);
    console.log(`Options: limit=${options.limit}, all=${options.all}, dryRun=${options.dryRun}`);
  }

  const pool = new Pool();

  try {
    const collectionResult = await pool.query(
      `SELECT id FROM rag.collection WHERE name = 'sf-housing'`
    );

    if (collectionResult.rows.length === 0) {
      console.error('Error: Collection "sf-housing" not found. Run pgpm deploy first.');
      process.exit(1);
    }

    const collectionId = collectionResult.rows[0].id;
    console.log(`Using collection: sf-housing (${collectionId})`);

    let totalDocuments = 0;
    let totalChunks = 0;

    if (options.remote) {
      // Remote loading from GitHub using @sf-ai/rag-loader
      const result = await loadFromRemote(
        pool,
        collectionId,
        options.keywords,
        options.dryRun
      );

      console.log('\n================================');
      console.log(`Total chunks loaded: ${result.loaded}`);
      console.log(`Files skipped (already loaded): ${result.skipped}`);
      console.log(
        `Files loaded: ${result.filesLoaded.length > 0 ? result.filesLoaded.join(', ') : '(none - all already loaded)'}`
      );
    }else {
      // Local file loading
      if (!existsSync(chunksDir)) {
        console.error(`Error: Chunks directory not found: ${chunksDir}`);
        console.error('Use --remote to fetch from GitHub instead.');
        process.exit(1);
      }
      
      const chunkFiles = getChunkFiles(chunksDir, options);
      console.log(`Found ${chunkFiles.length} chunk file(s) to load`);

      if (chunkFiles.length === 0) {
        console.log('No chunk files found.');
        return;
      }

      for (const file of chunkFiles) {
        const filePath = join(chunksDir, file);
        console.log(`\nLoading ${file}...`);

        const { documents, chunks } = await loadChunkFile(pool, collectionId, filePath, options.dryRun);
        totalDocuments += documents;
        totalChunks += chunks;

        console.log(`  Loaded ${documents} documents, ${chunks} chunks`);
      }

      console.log('\n================================');
      console.log(`Total: ${totalDocuments} documents, ${totalChunks} chunks`);
    }
    
    if (options.dryRun) {
      console.log('(dry run - no data was inserted)');
    }
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error('Error:', err);
  process.exit(1);
});
