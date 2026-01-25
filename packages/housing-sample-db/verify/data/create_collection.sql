-- Verify data/create_collection
SELECT EXISTS (
  SELECT 1 FROM rag.collection WHERE name = 'sf-housing'
);
