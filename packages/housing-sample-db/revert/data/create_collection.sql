-- Revert data/create_collection
BEGIN;

-- Remove collection-model link
DELETE FROM rag.collection_model
WHERE collection_id IN (
  SELECT id FROM rag.collection WHERE name = 'sf-housing'
);

-- Remove the collection
DELETE FROM rag.collection WHERE name = 'sf-housing';

-- Note: We don't delete the embedding model as other collections might use it

COMMIT;
