-- Revert data/seed_collection from pg

BEGIN;

-- Delete chunks for documents in this collection
DELETE FROM rag.chunk
WHERE document_id IN (
  SELECT d.id FROM rag.document d
  JOIN rag.collection c ON c.id = d.collection_id
  WHERE c.name = 'my-collection'
);

-- Delete documents in this collection
DELETE FROM rag.document
WHERE collection_id IN (
  SELECT id FROM rag.collection WHERE name = 'my-collection'
);

-- Delete collection_model links
DELETE FROM rag.collection_model
WHERE collection_id IN (
  SELECT id FROM rag.collection WHERE name = 'my-collection'
);

-- Delete the collection
DELETE FROM rag.collection WHERE name = 'my-collection';

COMMIT;
