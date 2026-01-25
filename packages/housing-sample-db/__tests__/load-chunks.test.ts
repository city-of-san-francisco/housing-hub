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

describe('housing-sample-db chunk loading', () => {
  it('should have sf-housing collection', async () => {
    const result = await pg.query(`
      SELECT name, description FROM rag.collection WHERE name = 'sf-housing'
    `);
    expect(result.rows.length).toBe(1);
    expect(result.rows[0].name).toBe('sf-housing');
  });

  it('should have llama-embed-nemotron-8b model', async () => {
    const result = await pg.query(`
      SELECT name, provider, dimensions FROM rag.embedding_model 
      WHERE name = 'llama-embed-nemotron-8b'
    `);
    expect(result.rows.length).toBe(1);
    expect(result.rows[0].provider).toBe('nvidia');
    expect(result.rows[0].dimensions).toBe(4096);
  });

  it('should load chunks from a sample chunk file', async () => {
    const chunksDir = join(__dirname, '..', 'chunks');
    const filePath = join(chunksDir, '0000.json');
    const fileContent = readFileSync(filePath, 'utf-8');
    const data: ChunkFile = JSON.parse(fileContent);

    const collectionResult = await pg.query(
      `SELECT id FROM rag.collection WHERE name = 'sf-housing'`
    );
    const collectionId = collectionResult.rows[0].id;

    const chunkEntries = Object.entries(data.chunks).slice(0, 10);

    for (let i = 0; i < chunkEntries.length; i++) {
      const [chunkId, chunkData] = chunkEntries[i];
      const docUri = chunkData.doc_uri || `sf://housing/test-${i}`;
      const contentHash = hashContent(docUri + '-test-' + i);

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

    const chunkCount = await pg.query(`
      SELECT COUNT(*) as count FROM rag.chunk ch
      JOIN rag.document d ON d.id = ch.document_id
      JOIN rag.collection c ON c.id = d.collection_id
      WHERE c.name = 'sf-housing'
    `);

    expect(parseInt(chunkCount.rows[0].count, 10)).toBeGreaterThanOrEqual(10);
  });

  it('should preserve chunk metadata correctly', async () => {
    const chunksDir = join(__dirname, '..', 'chunks');
    const filePath = join(chunksDir, '0000.json');
    const fileContent = readFileSync(filePath, 'utf-8');
    const data: ChunkFile = JSON.parse(fileContent);

    const collectionResult = await pg.query(
      `SELECT id FROM rag.collection WHERE name = 'sf-housing'`
    );
    const collectionId = collectionResult.rows[0].id;

    const [chunkId, chunkData] = Object.entries(data.chunks)[0];
    const docUri = chunkData.doc_uri || 'sf://housing/metadata-test';
    const contentHash = hashContent(docUri + '-metadata-test');

    const docResult = await pg.query(
      `INSERT INTO rag.document (collection_id, source_uri, source_type, content, content_hash, metadata, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING id`,
      [
        collectionId,
        docUri,
        'json',
        'Metadata test document',
        contentHash,
        JSON.stringify(chunkData.metadata || {}),
        'chunked',
      ]
    );

    const documentId = docResult.rows[0].id;

    await pg.query(
      `INSERT INTO rag.chunk (document_id, content, chunk_index, start_offset, end_offset, token_count, metadata)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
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

    const result = await pg.query(
      `SELECT metadata FROM rag.chunk WHERE document_id = $1`,
      [documentId]
    );

    expect(result.rows.length).toBe(1);
    const metadata = result.rows[0].metadata;
    expect(metadata.chunk_id).toBe(chunkId);
    expect(metadata.keywords).toBeDefined();
    expect(Array.isArray(metadata.keywords)).toBe(true);
  });

  it('should handle chunk file with correct shard_index', async () => {
    const chunksDir = join(__dirname, '..', 'chunks');
    const filePath = join(chunksDir, '0000.json');
    const fileContent = readFileSync(filePath, 'utf-8');
    const data: ChunkFile = JSON.parse(fileContent);

    expect(data.shard_index).toBe(0);
    expect(typeof data.chunks).toBe('object');
    expect(Object.keys(data.chunks).length).toBeGreaterThan(0);
  });
});
