-- Verify data/seed_chunks
SELECT EXISTS (
  SELECT 1 FROM rag.document d
  JOIN rag.collection c ON c.id = d.collection_id
  WHERE c.name = 'sf-housing'
);
