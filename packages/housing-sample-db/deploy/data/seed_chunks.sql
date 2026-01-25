-- Deploy data/seed_chunks to pg
-- SF Housing RAG Database - Sample data seed
--
-- This seeds a SAMPLE of the housing data into PostgreSQL.
-- For full data, use the lazy-loading JSON files in chunks/ and shards/
--
-- Full dataset: 816,570 chunks
-- Sample size: ~1,000 chunks (evictions data)

-- requires: data/create_collection

BEGIN;

-- Create a function to bulk load chunks from JSON
CREATE OR REPLACE FUNCTION rag.load_housing_chunks_from_json(json_data jsonb)
RETURNS integer AS $$
DECLARE
  collection_id uuid;
  doc_id uuid;
  chunk_count integer := 0;
  chunk_record record;
BEGIN
  -- Get collection ID
  SELECT id INTO collection_id FROM rag.collection WHERE name = 'sf-housing';

  IF collection_id IS NULL THEN
    RAISE EXCEPTION 'Collection sf-housing not found. Run create_collection first.';
  END IF;

  -- Create a document for this batch
  INSERT INTO rag.document (collection_id, source_uri, source_type, content, content_hash, metadata, status)
  VALUES (
    collection_id,
    'sf://housing/batch',
    'json',
    'Batch import from housing-sample-db',
    'sha256:batch_' || md5(json_data::text),
    '{"source": "housing-sample-db", "type": "batch"}'::jsonb,
    'embedded'
  )
  ON CONFLICT (collection_id, content_hash) DO UPDATE SET status = 'embedded'
  RETURNING id INTO doc_id;

  -- Insert chunks from JSON
  FOR chunk_record IN
    SELECT
      key as chunk_id,
      value->>'content' as content,
      value->'metadata' as metadata,
      COALESCE((value->>'token_count')::integer, 250) as token_count,
      value->'keywords' as keywords
    FROM jsonb_each(json_data->'chunks')
  LOOP
    INSERT INTO rag.chunk (document_id, content, chunk_index, start_offset, end_offset, token_count, metadata)
    VALUES (
      doc_id,
      chunk_record.content,
      chunk_count,
      0,
      length(chunk_record.content),
      chunk_record.token_count,
      jsonb_build_object(
        'chunk_id', chunk_record.chunk_id,
        'keywords', chunk_record.keywords,
        'source_metadata', chunk_record.metadata
      )
    )
    ON CONFLICT (document_id, chunk_index) DO UPDATE SET
      content = EXCLUDED.content,
      metadata = EXCLUDED.metadata;

    chunk_count := chunk_count + 1;
  END LOOP;

  RETURN chunk_count;
END;
$$ LANGUAGE plpgsql;

-- Example: Load sample eviction data
-- In production, call this function with JSON from the chunks/ directory:
--   SELECT rag.load_housing_chunks_from_json(pg_read_file('/path/to/chunks/0000.json')::jsonb);
-- Or use a client to stream the JSON files

-- Insert sample documents to demonstrate the schema
INSERT INTO rag.document (collection_id, source_uri, source_type, content, content_hash, metadata, status)
SELECT
  c.id,
  'https://data.sfgov.org/resource/5cei-gny5',
  'api',
  'Eviction Notices dataset from SF Open Data',
  'sha256:eviction_notices_5cei-gny5',
  '{"dataset_id": "5cei-gny5", "dataset_name": "Eviction Notices", "total_rows": 47896}'::jsonb,
  'indexed'
FROM rag.collection c
WHERE c.name = 'sf-housing'
ON CONFLICT (collection_id, content_hash) DO NOTHING;

INSERT INTO rag.document (collection_id, source_uri, source_type, content, content_hash, metadata, status)
SELECT
  c.id,
  'https://data.sfgov.org/resource/i98e-djp9',
  'api',
  'Building Permits dataset from SF Open Data',
  'sha256:building_permits_i98e-djp9',
  '{"dataset_id": "i98e-djp9", "dataset_name": "Building Permits", "total_rows": 100000}'::jsonb,
  'indexed'
FROM rag.collection c
WHERE c.name = 'sf-housing'
ON CONFLICT (collection_id, content_hash) DO NOTHING;

INSERT INTO rag.document (collection_id, source_uri, source_type, content, content_hash, metadata, status)
SELECT
  c.id,
  'https://data.sfgov.org/resource/gm2e-bten',
  'api',
  'DBI Complaints dataset from SF Open Data',
  'sha256:dbi_complaints_gm2e-bten',
  '{"dataset_id": "gm2e-bten", "dataset_name": "DBI Complaints", "total_rows": 100000}'::jsonb,
  'indexed'
FROM rag.collection c
WHERE c.name = 'sf-housing'
ON CONFLICT (collection_id, content_hash) DO NOTHING;

-- Add a few sample chunks for demonstration
WITH eviction_doc AS (
  SELECT d.id FROM rag.document d
  JOIN rag.collection c ON c.id = d.collection_id
  WHERE c.name = 'sf-housing' AND d.content_hash = 'sha256:eviction_notices_5cei-gny5'
)
INSERT INTO rag.chunk (document_id, content, chunk_index, start_offset, end_offset, token_count, metadata)
SELECT
  eviction_doc.id,
  '# Eviction Notices

**Location**: 123 Mission St, San Francisco, CA

**Eviction Type**: Ellis Act
**File Date**: 2024-01-15
**Neighborhood**: Mission
**Supervisor District**: 9

**Constraints**: Senior tenant, Disabled tenant

This eviction notice was filed under the Ellis Act, which allows landlords to evict all tenants when removing a property from the rental market.',
  0,
  0,
  350,
  87,
  '{"chunk_id": "5cei-gny5-sample-001", "keywords": ["eviction", "ellis", "mission", "senior"]}'::jsonb
FROM eviction_doc
ON CONFLICT (document_id, chunk_index) DO NOTHING;

COMMIT;

-- Usage instructions in comments:
--
-- To load full data from JSON files:
--
-- 1. Using psql:
--    \set chunk_data `cat /path/to/housing-sample-db/chunks/0000.json`
--    SELECT rag.load_housing_chunks_from_json(:'chunk_data'::jsonb);
--
-- 2. Using a script:
--    for file in chunks/*.json; do
--      psql -c "SELECT rag.load_housing_chunks_from_json('$(cat $file)'::jsonb);"
--    done
--
-- 3. For lazy-loading from GitHub (recommended for browser):
--    Use the JavaScript loader in loader.js
