import { getConnections, PgTestClient } from 'pgsql-test';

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

describe('housing-data data', () => {
  it('should have my-collection collection', async () => {
    const result = await pg.query(`
      SELECT name, description FROM rag.collection WHERE name = 'my-collection'
    `);
    expect(result.rows.length).toBe(1);
  });

  it('should have text-embedding-3-small model', async () => {
    const result = await pg.query(`
      SELECT name, provider, dimensions FROM rag.embedding_model 
      WHERE name = 'text-embedding-3-small'
    `);
    expect(result.rows.length).toBe(1);
    expect(result.rows[0].provider).toBe('openai');
    expect(result.rows[0].dimensions).toBe(1536);
  });

  it('should have collection linked to model', async () => {
    const result = await pg.query(`
      SELECT cm.is_default 
      FROM rag.collection_model cm
      JOIN rag.collection c ON c.id = cm.collection_id
      JOIN rag.embedding_model m ON m.id = cm.model_id
      WHERE c.name = 'my-collection' AND m.name = 'text-embedding-3-small'
    `);
    expect(result.rows.length).toBe(1);
    expect(result.rows[0].is_default).toBe(true);
  });

  it('should have example documents', async () => {
    const result = await pg.query(`
      SELECT d.source_uri, d.status
      FROM rag.document d
      JOIN rag.collection c ON c.id = d.collection_id
      WHERE c.name = 'my-collection'
    `);
    expect(result.rows.length).toBeGreaterThan(0);
    expect(result.rows[0].status).toBe('embedded');
  });

  it('should have chunks for documents', async () => {
    const result = await pg.query(`
      SELECT ch.content, ch.chunk_index
      FROM rag.chunk ch
      JOIN rag.document d ON d.id = ch.document_id
      JOIN rag.collection c ON c.id = d.collection_id
      WHERE c.name = 'my-collection'
      ORDER BY ch.chunk_index
    `);
    expect(result.rows.length).toBeGreaterThan(0);
  });
});

