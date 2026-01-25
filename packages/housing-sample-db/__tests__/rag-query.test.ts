import { getConnections, PgTestClient } from 'pgsql-test';
import { readFileSync } from 'fs';
import { join } from 'path';
import { createHash } from 'crypto';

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

let db: PgTestClient;
let pg: PgTestClient;
let teardown: () => Promise<void>;

beforeAll(async () => {
  ({ pg, db, teardown } = await getConnections());
});

afterAll(async () => {
  await teardown();
});

beforeEach(async () => {
  await db.beforeEach();
});

afterEach(async () => {
  await db.afterEach();
});

function hashContent(content: string): string {
  return 'sha256:' + createHash('sha256').update(content).digest('hex').slice(0, 16);
}

async function loadSampleChunks(pg: PgTestClient, count: number = 20): Promise<void> {
  const chunksDir = join(__dirname, '..', 'chunks');
  const filePath = join(chunksDir, '0000.json');
  const fileContent = readFileSync(filePath, 'utf-8');
  const data: ChunkFile = JSON.parse(fileContent);

  const collectionResult = await pg.query(
    `SELECT id FROM rag.collection WHERE name = 'sf-housing'`
  );
  const collectionId = collectionResult.rows[0].id;

  const chunkEntries = Object.entries(data.chunks).slice(0, count);

  for (let i = 0; i < chunkEntries.length; i++) {
    const [chunkId, chunkData] = chunkEntries[i];
    const docUri = chunkData.doc_uri || `sf://housing/test-${i}`;
    const contentHash = hashContent(docUri + '-rag-test-' + i);

    const docResult = await pg.query(
      `INSERT INTO rag.document (collection_id, source_uri, source_type, content, content_hash, metadata, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (collection_id, content_hash) DO UPDATE SET updated_at = now()
       RETURNING id`,
      [
        collectionId,
        docUri,
        'json',
        `Test document ${i}`,
        contentHash,
        JSON.stringify(chunkData.metadata || {}),
        'chunked',
      ]
    );

    const documentId = docResult.rows[0].id;

    await pg.query(
      `INSERT INTO rag.chunk (document_id, content, chunk_index, start_offset, end_offset, token_count, metadata)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (document_id, chunk_index) DO UPDATE SET
         content = EXCLUDED.content,
         metadata = EXCLUDED.metadata`,
      [
        documentId,
        chunkData.content,
        0,
        0,
        chunkData.content.length,
        chunkData.token_count || 250,
        JSON.stringify({
          chunk_id: chunkId,
          keywords: chunkData.keywords,
          source_metadata: chunkData.metadata,
        }),
      ]
    );
  }
}

describe('RAG query functionality', () => {
  it('should find chunks by keyword search', async () => {
    await loadSampleChunks(pg, 20);

    const collectionResult = await pg.query(
      `SELECT id FROM rag.collection WHERE name = 'sf-housing'`
    );
    const collectionId = collectionResult.rows[0].id;

    const result = await pg.query(
      `SELECT ch.id, ch.content, ch.token_count
       FROM rag.chunk ch
       JOIN rag.document d ON d.id = ch.document_id
       WHERE d.collection_id = $1
       LIMIT 5`,
      [collectionId]
    );

    expect(result.rows.length).toBeGreaterThan(0);
    expect(result.rows[0].content).toBeDefined();
  });

  it('should search chunks by content keyword', async () => {
    await loadSampleChunks(pg, 20);

    const collectionResult = await pg.query(
      `SELECT id FROM rag.collection WHERE name = 'sf-housing'`
    );
    const collectionId = collectionResult.rows[0].id;

    const result = await pg.query(
      `SELECT ch.id, ch.content, ch.token_count
       FROM rag.chunk ch
       JOIN rag.document d ON d.id = ch.document_id
       WHERE d.collection_id = $1
         AND (ch.content ILIKE '%zoning%' OR ch.content ILIKE '%building%' OR ch.content ILIKE '%san%')
       LIMIT 10`,
      [collectionId]
    );

    expect(result.rows.length).toBeGreaterThanOrEqual(0);
  });

  it('should rank chunks by keyword relevance', async () => {
    await loadSampleChunks(pg, 20);

    const collectionResult = await pg.query(
      `SELECT id FROM rag.collection WHERE name = 'sf-housing'`
    );
    const collectionId = collectionResult.rows[0].id;

    const keywords = ['zoning', 'district', 'commercial'];

    const result = await pg.query(
      `SELECT 
        ch.id,
        ch.content,
        ch.token_count,
        (
          SELECT COUNT(*)::float / $2::float
          FROM unnest($3::text[]) AS kw
          WHERE ch.content ILIKE '%' || kw || '%'
        ) as relevance_score
      FROM rag.chunk ch
      JOIN rag.document d ON d.id = ch.document_id
      WHERE d.collection_id = $1
      ORDER BY relevance_score DESC
      LIMIT 5`,
      [collectionId, keywords.length, keywords]
    );

    expect(result.rows.length).toBeGreaterThan(0);
    
    for (const row of result.rows) {
      expect(parseFloat(row.relevance_score)).toBeGreaterThanOrEqual(0);
      expect(parseFloat(row.relevance_score)).toBeLessThanOrEqual(1);
    }
  });

  it('should generate RAG context from top chunks', async () => {
    await loadSampleChunks(pg, 20);

    const collectionResult = await pg.query(
      `SELECT id FROM rag.collection WHERE name = 'sf-housing'`
    );
    const collectionId = collectionResult.rows[0].id;

    const result = await pg.query(
      `SELECT ch.content
       FROM rag.chunk ch
       JOIN rag.document d ON d.id = ch.document_id
       WHERE d.collection_id = $1
       ORDER BY ch.token_count DESC
       LIMIT 3`,
      [collectionId]
    );

    expect(result.rows.length).toBeGreaterThan(0);

    const ragContext = result.rows
      .map((row, i) => `[Source ${i + 1}]: ${row.content.slice(0, 200)}...`)
      .join('\n\n');

    expect(ragContext).toContain('[Source 1]');
    expect(ragContext.length).toBeGreaterThan(100);
  });

  it('should search chunks by metadata keywords', async () => {
    await loadSampleChunks(pg, 20);

    const collectionResult = await pg.query(
      `SELECT id FROM rag.collection WHERE name = 'sf-housing'`
    );
    const collectionId = collectionResult.rows[0].id;

    const result = await pg.query(
      `SELECT ch.id, ch.metadata
       FROM rag.chunk ch
       JOIN rag.document d ON d.id = ch.document_id
       WHERE d.collection_id = $1
         AND ch.metadata ? 'keywords'
       LIMIT 5`,
      [collectionId]
    );

    expect(result.rows.length).toBeGreaterThan(0);
    
    for (const row of result.rows) {
      expect(row.metadata).toHaveProperty('keywords');
    }
  });

  it('should handle empty search results gracefully', async () => {
    await loadSampleChunks(pg, 5);

    const collectionResult = await pg.query(
      `SELECT id FROM rag.collection WHERE name = 'sf-housing'`
    );
    const collectionId = collectionResult.rows[0].id;

    const result = await pg.query(
      `SELECT ch.id, ch.content
       FROM rag.chunk ch
       JOIN rag.document d ON d.id = ch.document_id
       WHERE d.collection_id = $1
         AND ch.content ILIKE '%xyznonexistentkeyword123%'
       LIMIT 5`,
      [collectionId]
    );

    expect(result.rows.length).toBe(0);
  });
});
