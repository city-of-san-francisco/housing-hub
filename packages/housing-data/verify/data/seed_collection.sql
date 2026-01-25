-- Verify data/seed_collection on pg

BEGIN;

SELECT 1 FROM rag.collection WHERE name = 'my-collection';

ROLLBACK;
