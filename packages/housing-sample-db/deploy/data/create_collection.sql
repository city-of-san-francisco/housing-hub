-- Deploy data/create_collection to pg
-- made with <3 @ city-of-san-francisco

-- requires: rag-core

BEGIN;

-- Create the Housing collection
INSERT INTO rag.collection (name, description, chunk_config, metadata)
VALUES (
  'sf-housing',
  'San Francisco housing data including evictions, permits, complaints, violations, rent control, and property records',
  '{"strategy": "record", "max_tokens": 512, "overlap_tokens": 0}'::jsonb,
  '{
    "source": "data.sfgov.org",
    "namespace": "sf://housing",
    "schema_version": "2.0.0",
    "datasets": [
      "5cei-gny5",
      "gdc7-dmcn",
      "i98e-djp9",
      "gm2e-bten",
      "nbtm-fbw5",
      "wv5m-vpq2",
      "vw6y-z8j6"
    ],
    "stats": {
      "total_chunks": 816570,
      "total_shards": 5000
    }
  }'::jsonb
)
ON CONFLICT (name) DO UPDATE SET
  description = EXCLUDED.description,
  chunk_config = EXCLUDED.chunk_config,
  metadata = EXCLUDED.metadata;

-- Register embedding model (nvidia/llama-embed-nemotron-8b)
INSERT INTO rag.embedding_model (name, provider, dimensions, metadata)
VALUES (
  'llama-embed-nemotron-8b',
  'nvidia',
  4096,
  '{
    "description": "NVIDIA Llama Embed Nemotron 8B - SOTA embedding model",
    "parameters": "7.5B",
    "max_tokens": 32768,
    "nim_container": "nvcr.io/nim/nvidia/llama-embed-nemotron-8b:latest"
  }'::jsonb
)
ON CONFLICT (name) DO NOTHING;

-- Link collection to model
INSERT INTO rag.collection_model (collection_id, model_id, is_default)
SELECT c.id, m.id, true
FROM rag.collection c, rag.embedding_model m
WHERE c.name = 'sf-housing' AND m.name = 'llama-embed-nemotron-8b'
ON CONFLICT (collection_id, model_id) DO NOTHING;

COMMIT;
