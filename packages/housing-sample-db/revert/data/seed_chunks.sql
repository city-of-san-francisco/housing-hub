-- Revert data/seed_chunks
BEGIN;

-- Delete chunks for sf-housing collection
DELETE FROM rag.chunk
WHERE document_id IN (
  SELECT d.id FROM rag.document d
  JOIN rag.collection c ON c.id = d.collection_id
  WHERE c.name = 'sf-housing'
);

-- Delete documents for sf-housing collection
DELETE FROM rag.document
WHERE collection_id IN (
  SELECT id FROM rag.collection WHERE name = 'sf-housing'
);

-- Drop the helper function
DROP FUNCTION IF EXISTS rag.load_housing_chunks_from_json(jsonb);

COMMIT;
