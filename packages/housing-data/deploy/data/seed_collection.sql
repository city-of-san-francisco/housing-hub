-- Deploy data/seed_collection to pg
-- made with <3 @ city-of-san-francisco

-- requires: @sf-bot/rag-core

BEGIN;

-- Insert embedding model (if not exists)
INSERT INTO rag.embedding_model (name, provider, dimensions, metadata)
VALUES (
  'text-embedding-3-small',
  'openai',
  1536,
  '{"description": "OpenAI text-embedding-3-small model"}'::jsonb
)
ON CONFLICT (name) DO NOTHING;

-- Create the collection
INSERT INTO rag.collection (name, description, chunk_config, metadata)
VALUES (
  'my-collection',
  'housing-data',
  '{"strategy": "semantic", "max_tokens": 512, "overlap_tokens": 50}'::jsonb,
  '{"source": "housing-data", "version": "0.0.1"}'::jsonb
)
ON CONFLICT (name) DO NOTHING;

-- Link collection to model
INSERT INTO rag.collection_model (collection_id, model_id, is_default)
SELECT c.id, m.id, true
FROM rag.collection c, rag.embedding_model m
WHERE c.name = 'my-collection' AND m.name = 'text-embedding-3-small'
ON CONFLICT (collection_id, model_id) DO NOTHING;

-- Example document
INSERT INTO rag.document (collection_id, source_uri, source_type, content, content_hash, metadata, status)
SELECT 
  c.id,
  'https://example.com/my-collection/doc1',
  'url',
  'This is an example document for the my-collection collection. Replace this with your actual content.',
  'sha256:example_my-collection_001',
  '{"title": "Example Document", "category": "example"}'::jsonb,
  'embedded'
FROM rag.collection c
WHERE c.name = 'my-collection'
ON CONFLICT (collection_id, content_hash) DO NOTHING;

-- Example chunk for the document
WITH doc AS (
  SELECT d.id FROM rag.document d
  JOIN rag.collection c ON c.id = d.collection_id
  WHERE c.name = 'my-collection' AND d.content_hash = 'sha256:example_my-collection_001'
)
INSERT INTO rag.chunk (document_id, content, chunk_index, start_offset, end_offset, token_count, metadata)
SELECT 
  doc.id,
  'This is an example document for the my-collection collection. Replace this with your actual content.',
  0,
  0,
  100,
  20,
  '{"section": "introduction"}'::jsonb
FROM doc
ON CONFLICT (document_id, chunk_index) DO NOTHING;

COMMIT;
